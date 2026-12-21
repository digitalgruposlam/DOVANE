import { useTheme } from "../theme/ThemeContext";
import { useEffect, useRef, useState } from "react";
import {
  Image,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClosetSkeleton } from "../components/ClosetSkeleton";
import { ScanProgressBadge } from "../components/ScanProgressBadge";
import { RootStackParamList } from "../navigation/types";
import { ScanDraft, ScanJob, useScanQueue } from "../outfit/scanQueue";
import { WARDROBE_STEPS, WardrobeStep } from "../outfit/wardrobe";
import {
  addGarment,
  readUserWardrobe,
  updateGarment,
} from "../outfit/userWardrobe";
import { uploadImage } from "../auth/api";
import { normalizeCapturedImage } from "../utils/normalizeImage";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "AddGarment">;

type Draft = ScanDraft;

const GOAL = 5;
const GALLERY_LIMIT = 15;

export default function AddGarmentView({ navigation, route }: Props) {
  useTheme();
  const {
    jobs,
    ready: historyReady,
    enqueue: queuePhotos,
    patchJob,
    retryWithHints,
    withWardrobe,
  } = useScanQueue();
  const insets = useSafeAreaInsets();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit, setEdit] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [ownCount, setOwnCount] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const savedSeen = useRef(0);
  const manualSeen = useRef<Set<string>>(new Set());

  useEffect(() => {
    let alive = true;
    readUserWardrobe().then((list) => {
      if (alive) setOwnCount(list.filter((item) => !item.starter).length);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const detail = jobs.find((job) => job.id === editingId) ?? null;

  useEffect(() => {
    if (!detail) return;
    if (detail.draft) {
      setEdit((current) => current ?? { ...detail.draft!, size: detail.draft!.size });
      return;
    }
    if (detail.localUri && (detail.status === "needsManual" || detail.status === "skipped" || detail.status === "error")) {
      setEdit((current) => current ?? blankDraft(detail.localUri));
    }
  }, [detail]);

  useEffect(() => {
    const waiting = jobs.find(
      (job) => job.status === "needsManual" && job.draft && !manualSeen.current.has(job.id),
    );
    if (!waiting || editingId) return;
    manualSeen.current.add(waiting.id);
    setEdit({ ...waiting.draft!, size: waiting.draft!.size });
    setEditingId(waiting.id);
    setHint(waiting.message || "Completa la prenda a mano.");
  }, [jobs, editingId]);

  const processing = jobs.some((job) => job.status === "queued" || job.status === "scanning");
  const savedCount = jobs.filter((job) => job.status === "saved").length;

  useEffect(() => {
    const delta = savedCount - savedSeen.current;
    if (delta > 0) {
      const latest = [...jobs].reverse().find((job) => job.status === "saved" && job.draft);
      if (latest?.draft) setHint(`${latest.draft.name} quedó en ${stepTitle(latest.draft.step)}.`);
      setOwnCount((count) => count + delta);
      setError("");
    }
    savedSeen.current = savedCount;
  }, [jobs, savedCount]);

  function enqueue(assets: ImagePicker.ImagePickerAsset[]) {
    setError("");
    queuePhotos(assets, { dirty: Boolean(route.params?.dirty) });
  }

  async function burstCamera() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setError("Necesitas permitir la cámara para escanear la prenda.");
      return;
    }
    for (;;) {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.8,
        exif: true,
      });
      if (result.canceled || !result.assets[0]) break;
      enqueue(result.assets);
    }
  }

  async function pickGallery() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Necesitas permitir la galería para subir la prenda.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      exif: true,
      allowsMultipleSelection: true,
      selectionLimit: GALLERY_LIMIT,
    });
    if (result.canceled || !result.assets.length) return;
    enqueue(result.assets);
  }

  function openDetail(job: ScanJob) {
    if (job.draft) {
      setEdit({ ...job.draft, size: job.draft.size });
    } else if (job.localUri && (job.status === "needsManual" || job.status === "skipped" || job.status === "error")) {
      setEdit(blankDraft(job.localUri));
    } else {
      setEdit(null);
    }
    setEditingId(job.id);
    setError("");
  }

  function retryScan() {
    if (!edit || !editingId || saving) return;
    const job = jobs.find((entry) => entry.id === editingId);
    if (!job || job.garmentId) return;
    retryWithHints(
      job.id,
      {
        name: edit.name.trim() || undefined,
        step: edit.step,
        subtype: edit.subtype.trim() || undefined,
        size: edit.size.trim() || undefined,
        colorPrimary: edit.attributes.colorPrimary,
      },
      edit,
    );
    setEditingId(null);
    setEdit(null);
    setHint("Reintentando el análisis con tus datos…");
    setError("");
  }

  async function saveEdits() {
    if (!edit || !editingId || saving) return;
    const job = jobs.find((entry) => entry.id === editingId);
    if (!job) return;
    setSaving(true);
    setError("");
    try {
      const name = edit.name.trim() || "Prenda";
      const size = edit.size.trim();
      const subtype = edit.subtype.trim() || "Otro";
      if (job.garmentId) {
        await withWardrobe((email) =>
          updateGarment(job.garmentId as string, {
            name,
            step: edit.step,
            subtype,
            size: size || undefined,
          }, email),
        );
        patchJob(job.id, {
          status: "saved",
          draft: { ...edit, name, size, subtype },
          message: "Guardada",
        });
        setHint("Cambios guardados.");
      } else {
        let imageUri = edit.uri || job.localUri;
        if (!/^https?:\/\//i.test(imageUri)) {
          const normalized = await normalizeCapturedImage({
            uri: imageUri,
            width: job.width,
            height: job.height,
            exif: job.exif,
          });
          const imageBase64 = normalized.base64 ?? (await readUriAsBase64(normalized.uri));
          const uploaded = await uploadImage({
            imageBase64,
            mimeType: normalized.mimeType,
            folder: "dovane/wardrobe",
          });
          imageUri = uploaded.url;
        }
        const garment = await withWardrobe((email) =>
          addGarment({
            id: `g-${Date.now()}-manual`,
            name,
            step: edit.step,
            subtype,
            imageUri,
            size: size || undefined,
            attributes: edit.attributes,
            dirty: Boolean(job.dirty),
          }, email),
        );
        patchJob(job.id, {
          status: "saved",
          garmentId: garment.id,
          localUri: imageUri,
          draft: { ...edit, name, size, subtype, uri: imageUri },
          message: "Guardada",
        });
        setOwnCount((count) => count + 1);
        setHint(`${name} quedó en ${stepTitle(edit.step)}.`);
      }
      setEditingId(null);
      setEdit(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable hitSlop={10} onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>Nueva prenda</Text>
        <View style={styles.backBtn}>
          <ScanProgressBadge floating={false} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingBottom:
              Math.max(insets.bottom, 28) +
              (keyboardHeight > 0 ? Math.max(0, keyboardHeight - insets.bottom) : 0),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.lead}>Foto o galería. Si salen varias, eliges cuál.</Text>
        {ownCount < GOAL ? (
          <Text style={styles.goal}>{ownCount}/5 para armar looks</Text>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            onPress={() => void burstCamera()}
            disabled={!historyReady}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed, !historyReady && { opacity: 0.5 }]}
          >
            <Text style={styles.actionTitle}>Escanear</Text>
          </Pressable>
          <Pressable
            onPress={() => void pickGallery()}
            disabled={!historyReady}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed, !historyReady && { opacity: 0.5 }]}
          >
            <Text style={styles.actionTitle}>Galería</Text>
          </Pressable>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}

        <View style={styles.tray}>
          <Text style={styles.trayTitle}>{processing ? "Procesando" : "Historial"}</Text>
          {!historyReady ? (
            <ClosetSkeleton count={2} />
          ) : jobs.length === 0 ? (
            <Text style={styles.trayEmpty}>Sin escaneos aún</Text>
          ) : (
            [...jobs].reverse().map((job) => (
              <Pressable
                key={job.id}
                onPress={() => openDetail(job)}
                style={({ pressed }) => [styles.historyRow, pressed && styles.pressed]}
              >
                <Image
                  source={{ uri: job.draft?.uri || job.remoteUri || job.localUri }}
                  style={styles.historyPhoto}
                />
                <View style={styles.historyMeta}>
                  <Text style={styles.historyName} numberOfLines={1}>
                    {job.draft?.name || jobLabel(job)}
                  </Text>
                  <Text
                    style={[
                      styles.historySub,
                      job.status === "saved" && styles.trayStatusOk,
                      job.status === "needsManual" && styles.trayStatusWarn,
                      (job.status === "error" || job.status === "skipped") && styles.trayStatusBad,
                    ]}
                    numberOfLines={1}
                  >
                    {job.draft
                      ? `${stepTitle(job.draft.step)} · ${job.draft.subtype}`
                      : job.message || jobLabel(job)}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>

      <Modal
        visible={Boolean(editingId)}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setEditingId(null);
          setEdit(null);
        }}
      >
        <View style={styles.detailRoot}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              setEditingId(null);
              setEdit(null);
            }}
          />
          <View style={[styles.detailSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {detail ? (
                <>
                  {edit ? (
                    <View style={styles.form}>
                      <Image
                        source={{ uri: edit.uri || detail.remoteUri || detail.localUri }}
                        style={styles.photo}
                        resizeMode="cover"
                      />

                      <View style={styles.section}>
                        <Text style={styles.fieldLabel}>Nombre</Text>
                        <TextInput
                          value={edit.name}
                          onChangeText={(name) => setEdit({ ...edit, name })}
                          placeholder="Nombre"
                          placeholderTextColor={colors.tertiary}
                          style={styles.input}
                        />
                      </View>

                      <View style={styles.section}>
                        <Text style={styles.fieldLabel}>Talla</Text>
                        <TextInput
                          value={edit.size}
                          onChangeText={(size) => setEdit({ ...edit, size })}
                          placeholder="Opcional"
                          placeholderTextColor={colors.tertiary}
                          style={styles.input}
                        />
                      </View>

                      <View style={styles.section}>
                        <Text style={styles.fieldLabel}>Categoría</Text>
                        <View style={styles.chips}>
                          {WARDROBE_STEPS.map((step) => {
                            const on = edit.step === step.key;
                            return (
                              <Pressable
                                key={step.key}
                                onPress={() => setEdit({ ...edit, step: step.key })}
                                style={[styles.chip, on && styles.chipOn]}
                              >
                                <Text style={[styles.chipText, on && styles.chipTextOn]}>{step.title}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      <View style={styles.section}>
                        <Text style={styles.fieldLabel}>Tipo</Text>
                        <TextInput
                          value={edit.subtype}
                          onChangeText={(subtype) => setEdit({ ...edit, subtype })}
                          placeholder="Ej. Camisa, Jeans"
                          placeholderTextColor={colors.tertiary}
                          style={styles.input}
                        />
                      </View>

                      <View style={styles.metaBlock}>
                        <View style={styles.metaHeader}>
                          <Text style={styles.metaTitle}>Detalle</Text>
                          {!detail.garmentId ? (
                            <Pressable
                              accessibilityLabel="Reintentar análisis"
                              accessibilityRole="button"
                              hitSlop={8}
                              disabled={saving}
                              onPress={retryScan}
                              style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
                            >
                              <Text style={styles.retryIcon}>↻</Text>
                            </Pressable>
                          ) : null}
                        </View>
                        <View style={styles.metaGrid}>
                          <Meta label="Color" value={edit.attributes.colorPrimary} />
                          <Meta label="Material" value={edit.attributes.material} />
                          <Meta label="Silueta" value={edit.attributes.silhouette} />
                          <Meta label="Ajuste" value={edit.attributes.fit} />
                          <Meta label="Formalidad" value={edit.attributes.formality} />
                          <Meta label="Clima" value={edit.attributes.climate} />
                        </View>
                        {edit.notes ? <Text style={styles.notes}>{edit.notes}</Text> : null}
                      </View>

                      <Pressable
                        disabled={saving}
                        onPress={() => void saveEdits()}
                        style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
                      >
                        <Text style={styles.saveText}>
                          {saving ? "Guardando…" : detail.garmentId ? "Guardar cambios" : "Guardar prenda"}
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Text style={styles.detailWait}>{detail.message || jobLabel(detail)}</Text>
                  )}
                </>
              ) : null}
              <Pressable
                onPress={() => {
                  setEditingId(null);
                  setEdit(null);
                }}
                style={styles.modalClose}
              >
                <Text style={styles.modalCloseText}>Cerrar</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function stepTitle(step: WardrobeStep) {
  return WARDROBE_STEPS.find((entry) => entry.key === step)?.title ?? step;
}

function blankDraft(uri: string): Draft {
  return {
    uri,
    name: "",
    step: "arriba",
    subtype: "",
    size: "",
    attributes: { colorPrimary: "desconocido" },
  };
}

function jobLabel(job: ScanJob) {
  if (job.status === "queued") return "En cola";
  if (job.status === "scanning") return "Procesando";
  if (job.status === "needsChoice") return "Elige prenda";
  if (job.status === "needsManual") return "Editar a mano";
  if (job.status === "saved") return job.draft?.name || "Guardada";
  return job.status === "skipped" ? "Otra foto" : "Error";
}

async function readUriAsBase64(uri: string) {
  const response = await fetch(uri);
  const blob = await response.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const value = String(reader.result ?? "");
      const comma = value.indexOf(",");
      resolve(comma >= 0 ? value.slice(comma + 1) : value);
    };
    reader.onerror = () => reject(new Error("No se pudo leer la foto."));
    reader.readAsDataURL(blob);
  });
}

function Meta({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <View style={styles.metaItem}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={styles.metaValue}>{value}</Text>
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    maxWidth: 430,
    width: "100%",
    alignSelf: "center",
  },
  topBar: {
    height: 48,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  backChevron: {
    color: colors.label,
    fontSize: 34,
    lineHeight: 34,
    marginTop: -2,
  },
  topTitle: {
    ...type.headline,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 12,
  },
  lead: {
    ...type.callout,
    color: colors.secondary,
  },
  goal: {
    ...type.footnote,
    fontWeight: "600",
    marginTop: -4,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  actionTitle: {
    ...type.headline,
  },
  tray: {
    gap: 8,
    marginTop: 4,
  },
  trayTitle: {
    ...type.headline,
  },
  trayEmpty: {
    ...type.footnote,
    color: colors.secondary,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
  },
  historyPhoto: {
    width: 56,
    height: 70,
    borderRadius: 10,
    backgroundColor: colors.surfaceRaised,
  },
  historyMeta: {
    flex: 1,
    gap: 2,
  },
  historyName: {
    ...type.headline,
  },
  historySub: {
    ...type.footnote,
  },
  detailRoot: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  detailSheet: {
    maxHeight: "88%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
    paddingHorizontal: 18,
  },
  detailWait: {
    ...type.callout,
    padding: 16,
  },
  trayRow: {
    gap: 10,
    paddingVertical: 4,
  },
  trayItem: {
    width: 84,
    gap: 6,
  },
  trayPhoto: {
    width: 84,
    height: 104,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
  },
  trayStatus: {
    ...type.caption,
    textAlign: "center",
  },
  trayStatusOk: {
    color: colors.success,
  },
  trayStatusWarn: {
    color: "#C48A2A",
  },
  trayStatusBad: {
    color: colors.danger,
  },
  error: {
    ...type.footnote,
    color: colors.danger,
  },
  hint: {
    ...type.footnote,
    color: colors.success,
  },
  form: {
    gap: 14,
    paddingBottom: 8,
  },
  photo: {
    width: "100%",
    aspectRatio: 1.15,
    borderRadius: radius.group,
    borderCurve: "continuous",
    backgroundColor: colors.surfaceRaised,
  },
  section: {
    gap: 6,
  },
  fieldLabel: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 0.4,
    color: colors.secondary,
  },
  input: {
    ...type.body,
    height: 46,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surfaceRaised,
    color: colors.label,
    paddingHorizontal: 14,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surfaceRaised,
  },
  chipOn: {
    backgroundColor: colors.label,
    borderColor: colors.label,
  },
  chipText: {
    ...type.footnote,
    color: colors.secondary,
    fontWeight: "600",
  },
  chipTextOn: {
    color: colors.bg,
  },
  metaBlock: {
    gap: 12,
    paddingTop: 4,
    paddingBottom: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  metaHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    gap: 8,
  },
  metaTitle: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 0.4,
    color: colors.secondary,
  },
  retryBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
    backgroundColor: colors.surfaceRaised,
  },
  retryIcon: {
    fontSize: 18,
    color: colors.link,
    lineHeight: 20,
    fontWeight: "700",
  },
  metaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  metaItem: {
    width: "47%",
    gap: 4,
  },
  metaLabel: {
    ...type.caption,
  },
  metaValue: {
    ...type.footnote,
    color: colors.label,
    fontWeight: "600",
  },
  notes: {
    ...type.callout,
    lineHeight: 22,
    marginTop: 4,
  },
  saveBtn: {
    marginTop: 4,
    height: 52,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: colors.label,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: {
    ...type.headline,
    color: colors.bg,
    letterSpacing: 0.3,
  },
  pressed: {
    opacity: 0.82,
  },
  modalClose: {
    alignItems: "center",
    paddingVertical: 6,
  },
  modalCloseText: {
    ...type.headline,
    color: colors.link,
  },
}));
