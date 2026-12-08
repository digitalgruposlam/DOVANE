import { useTheme } from "../theme/ThemeContext";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Keyboard,
  LayoutChangeEvent,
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
import { analyzeGarmentPhoto, uploadImage } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { useTrialNotice } from "../auth/TrialNotice";
import { RootStackParamList } from "../navigation/types";
import { WARDROBE_STEPS, WardrobeStep } from "../outfit/wardrobe";
import { addGarment, GarmentAttributes } from "../outfit/userWardrobe";
import { vaneGold } from "../theme/gold";
import { colors, getThemeMode, radius, type, liveStyles } from "../theme/ios";
import { normalizeCapturedImage } from "../utils/normalizeImage";

type Props = NativeStackScreenProps<RootStackParamList, "AddGarment">;

type Draft = {
  uri: string;
  base64?: string;
  mimeType: string;
  name: string;
  step: WardrobeStep;
  subtype: string;
  size: string;
  attributes: GarmentAttributes;
  notes?: string;
};

export default function AddGarmentView({ navigation, route }: Props) {
  useTheme();
  const { session } = useAuth();
  const { noteSpend, explainTrial, guardTokens } = useTrialNotice();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [scanHeight, setScanHeight] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scanAnim = useRef(new Animated.Value(0)).current;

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

  const subtypes = useMemo(() => {
    if (!draft) return [];
    const step = WARDROBE_STEPS.find((entry) => entry.key === draft.step);
    return (step?.subtypes ?? []).filter((item) => item !== "Todos");
  }, [draft]);

  useEffect(() => {
    if (!busy || scanHeight <= 0) {
      scanAnim.stopAnimation();
      scanAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [busy, scanAnim, scanHeight]);

  const scanTranslateY =
    scanHeight > 0
      ? scanAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, Math.max(scanHeight - 3, 0)],
        })
      : 0;

  function onScanLayout(e: LayoutChangeEvent) {
    setScanHeight(e.nativeEvent.layout.height);
  }

  async function pick(source: "library" | "camera") {
    if (busy || saving) return;
    setError("");
    setHint("");

    if (source === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError("Necesitas permitir la cámara para escanear la prenda.");
        return;
      }
    } else {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError("Necesitas permitir la galería para subir la prenda.");
        return;
      }
    }

    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.8,
            exif: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.8,
            exif: true,
          });

    if (result.canceled || !result.assets[0]) return;
    if (guardTokens(1)) return;
    const asset = result.assets[0];
    setDraft(null);
    setBusy(true);
    try {
      const normalized = await normalizeCapturedImage({
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        exif: asset.exif as Record<string, unknown> | undefined,
      });
      const mimeType = normalized.mimeType;
      setPreviewUri(normalized.uri);
      const imageBase64 = normalized.base64 ?? (await readUriAsBase64(normalized.uri));
      const scan = await analyzeGarmentPhoto({
        imageBase64,
        mimeType,
        email: session?.email,
      });
      await noteSpend(scan.tokens);

      if (!scan.accepted) {
        setError(scan.message || "Esta no. Tiene que ser una prenda.");
        return;
      }
      if (!scan.lightOk) {
        setHint(scan.message || "La luz no alcanza. Toma otra foto.");
        return;
      }
      if (!scan.step) {
        setError("No pude clasificar la prenda. Intenta de nuevo.");
        return;
      }

      setDraft({
        uri: normalized.uri,
        base64: normalized.base64,
        mimeType,
        name: scan.name?.trim() || "Prenda",
        step: scan.step,
        subtype: scan.subtype?.trim() || "Otro",
        size: "",
        attributes: {
          colorPrimary: scan.colorPrimary || "desconocido",
          colorSecondary: scan.colorSecondary,
          colorTemperature: scan.colorTemperature,
          material: scan.material,
          texture: scan.texture,
          silhouette: scan.silhouette,
          fit: scan.fit,
          formality: scan.formality,
          climate: scan.climate,
          layerRole: scan.layerRole,
          notes: scan.notes,
        },
        notes: scan.notes,
      });
      setHint(scan.message || "Prenda lista. Revisa y guarda.");
    } catch (cause) {
      if (explainTrial(cause)) {
        setError("");
        return;
      }
      setError(cause instanceof Error ? cause.message : "No se pudo analizar la prenda.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    setError("");
    try {
      const base64 = draft.base64
        ? draft.base64
        : draft.uri.startsWith("data:")
          ? draft.uri.slice(draft.uri.indexOf(",") + 1)
          : await readUriAsBase64(draft.uri);
      const uploaded = await uploadImage({
        imageBase64: base64,
        mimeType: draft.mimeType,
        folder: "dovane/wardrobe",
      });
      const imageUri = uploaded.url;
      await addGarment({
        id: `g-${Date.now()}`,
        name: draft.name.trim() || "Prenda",
        step: draft.step,
        subtype: draft.subtype.trim() || "Otro",
        imageUri,
        size: draft.size.trim() || undefined,
        attributes: draft.attributes,
        dirty: Boolean(route.params?.dirty),
      });
      navigation.goBack();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  const showPreview = Boolean(previewUri) && (busy || !draft);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable hitSlop={10} onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>Nueva prenda</Text>
        <View style={styles.backBtn} />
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
        <Text style={styles.lead}>
          Sube una foto o escanea con la cámara. Mejor sobre cama o gancho, con buena luz; en calzado
          evita fotos con el pie puesto. DOVANE lee color, material, corte y formalidad.
        </Text>

        <View style={styles.actions}>
          <Pressable
            disabled={busy || saving}
            onPress={() => pick("camera")}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Text style={styles.actionTitle}>Escanear</Text>
            <Text style={styles.actionBody}>Tomar foto</Text>
          </Pressable>
          <Pressable
            disabled={busy || saving}
            onPress={() => pick("library")}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Text style={styles.actionTitle}>Subir</Text>
            <Text style={styles.actionBody}>Desde galería</Text>
          </Pressable>
        </View>

        {showPreview && previewUri ? (
          <View style={styles.scanCard}>
            <View style={styles.scanFrame} onLayout={onScanLayout}>
              <Image source={{ uri: previewUri }} style={styles.scanPhoto} resizeMode="cover" />
              {busy ? (
                <>
                  <View style={styles.scanDim} pointerEvents="none" />
                  <View style={styles.scanCorners} pointerEvents="none">
                    <View style={[styles.corner, styles.cornerTL]} />
                    <View style={[styles.corner, styles.cornerTR]} />
                    <View style={[styles.corner, styles.cornerBL]} />
                    <View style={[styles.corner, styles.cornerBR]} />
                  </View>
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.scanBeam, { transform: [{ translateY: scanTranslateY }] }]}
                  />
                </>
              ) : null}
            </View>
            <Text style={styles.scanCaption}>
              {busy ? "Analizando prenda…" : error ? "Revisa la foto e intenta de nuevo" : "Listo"}
            </Text>
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}

        {draft ? (
          <View style={styles.card}>
            <Image source={{ uri: draft.uri }} style={styles.photo} resizeMode="cover" />

            <Text style={styles.fieldLabel}>Nombre</Text>
            <TextInput
              value={draft.name}
              onChangeText={(name) => setDraft({ ...draft, name })}
              placeholder="Nombre de la prenda"
              placeholderTextColor={colors.tertiary}
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>Talla (tú la escribes)</Text>
            <TextInput
              value={draft.size}
              onChangeText={(size) => setDraft({ ...draft, size })}
              placeholder="Ej. M, 32, 9"
              placeholderTextColor={colors.tertiary}
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>Categoría</Text>
            <View style={styles.chips}>
              {WARDROBE_STEPS.map((step) => {
                const on = draft.step === step.key;
                return (
                  <Pressable
                    key={step.key}
                    onPress={() =>
                      setDraft({
                        ...draft,
                        step: step.key,
                        subtype: step.subtypes.find((s) => s !== "Todos") || "Otro",
                      })
                    }
                    style={[styles.chip, on && styles.chipOn]}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{step.title}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Tipo</Text>
            <View style={styles.chips}>
              {subtypes.map((subtype) => {
                const on = draft.subtype === subtype;
                return (
                  <Pressable
                    key={subtype}
                    onPress={() => setDraft({ ...draft, subtype })}
                    style={[styles.chip, on && styles.chipOn]}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{subtype}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.metaGrid}>
              <Meta label="Color" value={draft.attributes.colorPrimary} />
              <Meta label="Material" value={draft.attributes.material} />
              <Meta label="Silueta" value={draft.attributes.silhouette} />
              <Meta label="Ajuste" value={draft.attributes.fit} />
              <Meta label="Formalidad" value={draft.attributes.formality} />
              <Meta label="Clima" value={draft.attributes.climate} />
            </View>

            {draft.notes ? <Text style={styles.notes}>{draft.notes}</Text> : null}

            <Pressable
              disabled={saving}
              onPress={save}
              style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
            >
              <Text style={styles.saveText}>
                {saving
                  ? "Guardando…"
                  : route.params?.dirty
                    ? "Guardar en ropa sucia"
                    : "Guardar en armario"}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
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
    paddingTop: 8,
    gap: 14,
  },
  lead: {
    ...type.callout,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    minHeight: 88,
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    padding: 14,
    justifyContent: "center",
    gap: 4,
  },
  actionTitle: {
    ...type.headline,
  },
  actionBody: {
    ...type.footnote,
  },
  scanCard: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  scanFrame: {
    width: "100%",
    aspectRatio: 0.85,
    backgroundColor: colors.surfaceRaised,
    overflow: "hidden",
  },
  scanPhoto: {
    ...StyleSheet.absoluteFill,
  },
  scanDim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.28)",
  },
  scanCorners: {
    ...StyleSheet.absoluteFill,
  },
  corner: {
    position: "absolute",
    width: 28,
    height: 28,
    borderColor: vaneGold(getThemeMode()).solid,
  },
  cornerTL: {
    top: 14,
    left: 14,
    borderTopWidth: 2,
    borderLeftWidth: 2,
  },
  cornerTR: {
    top: 14,
    right: 14,
    borderTopWidth: 2,
    borderRightWidth: 2,
  },
  cornerBL: {
    bottom: 14,
    left: 14,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
  },
  cornerBR: {
    bottom: 14,
    right: 14,
    borderBottomWidth: 2,
    borderRightWidth: 2,
  },
  scanBeam: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: vaneGold(getThemeMode()).solid,
    shadowColor: vaneGold(getThemeMode()).solid,
    shadowOpacity: 0.9,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  scanCaption: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 0.4,
    color: vaneGold(getThemeMode()).solid,
    textAlign: "center",
    paddingVertical: 12,
  },
  error: {
    ...type.callout,
    color: colors.danger,
  },
  hint: {
    ...type.callout,
    color: colors.success,
  },
  card: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    overflow: "hidden",
    paddingBottom: 16,
    gap: 8,
  },
  photo: {
    width: "100%",
    aspectRatio: 0.85,
    backgroundColor: colors.surfaceRaised,
  },
  fieldLabel: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 0.4,
    paddingHorizontal: 14,
    marginTop: 6,
  },
  input: {
    marginHorizontal: 14,
    height: 44,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surfaceRaised,
    color: colors.label,
    paddingHorizontal: 12,
    ...type.body,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 14,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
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
  metaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingHorizontal: 14,
    marginTop: 6,
  },
  metaItem: {
    width: "47%",
    gap: 2,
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
    paddingHorizontal: 14,
    marginTop: 4,
  },
  saveBtn: {
    marginTop: 10,
    marginHorizontal: 14,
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
}));
