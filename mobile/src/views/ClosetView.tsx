import { useTheme } from "../theme/ThemeContext";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../auth/AuthContext";
import { DEFAULT_TOKENS } from "../auth/session";
import { AppTab, FloatingTabBar } from "../components/FloatingTabBar";
import { ClosetSkeleton } from "../components/ClosetSkeleton";
import { GarmentPhoto } from "../components/GarmentPhoto";
import { ScanProgressBadge } from "../components/ScanProgressBadge";
import { MenuIcon, TrashIcon } from "../components/TabIcons";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { SideDrawer } from "../components/SideDrawer";
import { RootStackParamList } from "../navigation/types";
import { WARDROBE_STEPS, WardrobeStep } from "../outfit/wardrobe";
import {
  deleteGarment,
  deleteStarterGarments,
  ensureStarterWardrobe,
  keepStarterGarment,
  markGarmentDirty,
  stepLabel,
  StoredGarment,
  updateGarment,
} from "../outfit/userWardrobe";
import { colors, radius, type, liveStyles } from "../theme/ios";

const brandMark = require("../../assets/dovane-wordmark.png");

type Props = NativeStackScreenProps<RootStackParamList, "Closet">;

type FilterKey = "all" | WardrobeStep;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Todo" },
  { key: "arriba", label: "Torso" },
  { key: "abajo", label: "Pierna" },
  { key: "calzado", label: "Calzado" },
  { key: "extras", label: "Extras" },
];

export default function ClosetView({ navigation }: Props) {
  const { mode } = useTheme();
  const insets = useSafeAreaInsets();
  const { session, signOut } = useAuth();
  const [tab, setTab] = useState<AppTab>("closet");
  const [menuOpen, setMenuOpen] = useState(false);
  const [items, setItems] = useState<StoredGarment[]>([]);
  const [booting, setBooting] = useState(true);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [selected, setSelected] = useState<StoredGarment | null>(null);
  const [pendingDelete, setPendingDelete] = useState<StoredGarment | null>(null);
  const [pendingKeep, setPendingKeep] = useState<StoredGarment | null>(null);
  const [trialOpen, setTrialOpen] = useState(false);
  const [wipingTrials, setWipingTrials] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editSize, setEditSize] = useState("");
  const [editStep, setEditStep] = useState<WardrobeStep>("arriba");
  const [editSubtype, setEditSubtype] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  const fullName = session?.name?.trim() || "";
  const name = fullName.split(/\s+/)[0] || "Usuario";
  const tokens = session?.tokens ?? DEFAULT_TOKENS;

  const reload = useCallback(() => {
    let alive = true;
    ensureStarterWardrobe()
      .then((list) => {
        if (!alive) return;
        setItems(list);
      })
      .catch(() => {
        if (!alive) return;
        setItems([]);
      })
      .finally(() => {
        if (alive) setBooting(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useFocusEffect(reload);

  const visible = useMemo(() => {
    const pool = filter === "all" ? items : items.filter((item) => item.step === filter);
    return pool.filter((item) => !item.dirty);
  }, [filter, items]);

  const dirtyCount = useMemo(() => items.filter((item) => item.dirty).length, [items]);
  const hasTrials = useMemo(() => items.some((item) => item.starter), [items]);
  const trials = useMemo(() => items.filter((item) => item.starter), [items]);

  function onSelectTab(next: AppTab) {
    setTab(next);
    if (next === "closet") return;
    if (next === "home") {
      navigation.navigate("Home");
      return;
    }
    if (next === "outfits") {
      navigation.navigate("CreateOutfit");
      return;
    }
    if (next === "shop") {
      navigation.navigate("Shop");
    }
  }

  async function handleSignOut() {
    await signOut();
    navigation.reset({
      index: 0,
      routes: [{ name: "Welcome" }],
    });
  }

  function openItem(item: StoredGarment) {
    setEditing(false);
    setSelected(item);
  }

  function beginEdit(item: StoredGarment) {
    setEditName(item.name);
    setEditSize(item.size ?? "");
    setEditStep(item.step);
    setEditSubtype(item.subtype);
    setEditing(true);
  }

  async function toggleDirty(item?: StoredGarment) {
    const target = item ?? selected;
    if (!target) return;
    const next = await markGarmentDirty(target.id, !target.dirty);
    if (!next) return;
    setSelected((current) => (current?.id === next.id ? next : current));
    setItems((current) => current.map((entry) => (entry.id === next.id ? next : entry)));
  }

  async function saveEdit() {
    if (!selected || editSaving) return;
    setEditSaving(true);
    try {
      const next = await updateGarment(selected.id, {
        name: editName.trim() || "Prenda",
        size: editSize.trim() || undefined,
        step: editStep,
        subtype: editSubtype.trim() || "Otro",
      });
      if (!next) return;
      setSelected(next);
      setItems((current) => current.map((item) => (item.id === next.id ? next : item)));
      setEditing(false);
    } finally {
      setEditSaving(false);
    }
  }

  async function removeItem(id: string) {
    await deleteGarment(id);
    setSelected((current) => (current?.id === id ? null : current));
    setItems((current) => current.filter((item) => item.id !== id));
  }

  function confirmDelete(item?: StoredGarment) {
    const target = item ?? selected;
    if (!target) return;
    setPendingDelete(target);
  }

  async function confirmPendingDelete() {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    setPendingDelete(null);
    await removeItem(id);
  }

  async function confirmKeep() {
    if (!pendingKeep) return;
    const id = pendingKeep.id;
    setPendingKeep(null);
    const next = await keepStarterGarment(id);
    if (!next) return;
    setItems((current) => current.map((item) => (item.id === next.id ? next : item)));
    setSelected((current) => (current?.id === next.id ? next : current));
  }

  function renderCard(item: StoredGarment) {
    return (
      <View key={item.id} style={styles.card}>
        <View style={styles.photoWrap}>
          <Pressable onPress={() => openItem(item)} style={({ pressed }) => pressed && styles.pressed}>
            <GarmentPhoto uri={item.imageUri} style={styles.photo} />
          </Pressable>
          {item.starter && !item.dirty ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Prueba</Text>
            </View>
          ) : null}
          <View style={styles.cornerStack}>
            <Pressable
              accessibilityLabel="Borrar prenda"
              onPress={() => confirmDelete(item)}
              style={({ pressed }) => [styles.deleteCorner, pressed && styles.pressed]}
            >
              <TrashIcon size={15} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
        <Pressable onPress={() => openItem(item)} style={({ pressed }) => pressed && styles.pressed}>
          <View style={styles.cardMeta}>
            <Text style={styles.cardName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.cardSub} numberOfLines={1}>
              {stepLabel(item.step)} · {item.subtype}
            </Text>
          </View>
        </Pressable>
        {item.starter ? (
          <Pressable
            accessibilityLabel="Conservar prenda"
            onPress={() => setPendingKeep(item)}
            style={({ pressed }) => [styles.dirtyBtn, pressed && styles.pressed]}
          >
            <Text style={styles.dirtyBtnText}>Conservar</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityLabel={item.dirty ? "Sacar de ropa sucia" : "Marcar sucia"}
            onPress={() => void toggleDirty(item)}
            style={({ pressed }) => [styles.dirtyBtn, item.dirty && styles.dirtyBtnOn, pressed && styles.pressed]}
          >
            <Text style={[styles.dirtyBtnText, item.dirty && styles.dirtyBtnTextOn]}>Sucia</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.column, { paddingTop: insets.top + 8 }]}>
        <View style={styles.topBar}>
          <View style={styles.menuSide}>
            <Pressable hitSlop={8} style={styles.topBtn} onPress={() => setMenuOpen(true)}>
              <MenuIcon size={22} color={colors.label} />
            </Pressable>
            <ScanProgressBadge />
          </View>
          <Image
            source={brandMark}
            style={[styles.brand, mode === "light" && styles.brandDark]}
            resizeMode="contain"
            accessibilityLabel="DOVANE"
          />
          <Pressable hitSlop={8} style={styles.topBtn} onPress={() => navigation.navigate("Profile")}>
            <ProfileAvatar uri={session?.avatarUri} name={fullName || name} size={34} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: 120 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Armario</Text>
          {hasTrials ? (
            <View style={styles.disclaimer}>
              <Text style={styles.disclaimerTitle}>Prendas de prueba</Text>
              <Text style={styles.disclaimerBody}>
                Temporales. Guarda las que sí tienes; el resto se borra en una semana.
              </Text>
            </View>
          ) : null}

          {hasTrials ? (
            <Pressable
              onPress={() => setTrialOpen(true)}
              style={({ pressed }) => [styles.trialBtn, pressed && styles.pressed]}
            >
              <Text style={styles.trialBtnText}>Quitar pruebas</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => navigation.navigate("AddGarment")}
            style={({ pressed }) => [styles.newBtn, pressed && styles.pressed]}
          >
            <Text style={styles.newBtnText}>NUEVA PRENDA</Text>
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate("DirtyLaundry")}
            style={({ pressed }) => [styles.laundryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.laundryBtnText}>
              {dirtyCount > 0 ? `Ropa sucia · ${dirtyCount}` : "Ropa sucia"}
            </Text>
          </Pressable>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
          >
            {FILTERS.map((entry) => {
              const on = filter === entry.key;
              return (
                <Pressable
                  key={entry.key}
                  onPress={() => setFilter(entry.key)}
                  style={[styles.filterChip, on && styles.filterChipOn]}
                >
                  <Text style={[styles.filterText, on && styles.filterTextOn]}>{entry.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {booting ? (
            <ClosetSkeleton />
          ) : visible.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Sin prendas aquí</Text>
              <Text style={styles.emptyBody}>
                Agrega una prenda con foto. La ropa sucia está en su propia pantalla.
              </Text>
            </View>
          ) : (
            <View style={styles.grid}>{visible.map((item) => renderCard(item))}</View>
          )}
        </ScrollView>

        <FloatingTabBar active={tab} onChange={onSelectTab} />
      </View>

      <SideDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeTab={tab}
        onSelectTab={onSelectTab}
        userName={fullName || name}
        avatarUri={session?.avatarUri}
        tokens={tokens}
        onSignOut={handleSignOut}
        onSelectSetting={(key) => {
          if (key === "profile") navigation.navigate("Profile");
          if (key === "settings") navigation.navigate("Settings");
          if (key === "terms") navigation.navigate("TermsPrivacy");
        }}
        onSelectMyOutfits={() => navigation.navigate("MyOutfits")}
        onSelectPlanner={() => navigation.navigate("Planner")}
        onSelectRecentlyViewed={() => navigation.navigate("RecentlyViewed")}
      />

      <Modal
        visible={Boolean(selected)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setEditing(false);
          setSelected(null);
        }}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              setEditing(false);
              setSelected(null);
            }}
          />
          {selected ? (
            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
              <GarmentPhoto uri={selected.imageUri} style={styles.sheetPhoto} />
              {editing ? (
                <ScrollView style={styles.editScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.editForm}>
                  <View style={styles.editSection}>
                    <Text style={styles.fieldLabel}>Nombre</Text>
                    <TextInput
                      value={editName}
                      onChangeText={setEditName}
                      placeholder="Nombre"
                      placeholderTextColor={colors.tertiary}
                      style={styles.fieldInput}
                    />
                  </View>
                  <View style={styles.editSection}>
                    <Text style={styles.fieldLabel}>Talla (opcional)</Text>
                    <TextInput
                      value={editSize}
                      onChangeText={setEditSize}
                      placeholder="Ej. M, 32, 9"
                      placeholderTextColor={colors.tertiary}
                      style={styles.fieldInput}
                    />
                  </View>
                  <View style={styles.editSection}>
                    <Text style={styles.fieldLabel}>Categoría</Text>
                    <View style={styles.chips}>
                      {WARDROBE_STEPS.map((step) => {
                        const on = editStep === step.key;
                        return (
                          <Pressable
                            key={step.key}
                            onPress={() => setEditStep(step.key)}
                            style={[styles.chip, on && styles.chipOn]}
                          >
                            <Text style={[styles.chipText, on && styles.chipTextOn]}>{step.title}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                  <View style={styles.editSection}>
                    <Text style={styles.fieldLabel}>Tipo</Text>
                    <TextInput
                      value={editSubtype}
                      onChangeText={setEditSubtype}
                      placeholder="Ej. Camisa, Jeans"
                      placeholderTextColor={colors.tertiary}
                      style={styles.fieldInput}
                    />
                  </View>
                </ScrollView>
              ) : (
                <>
                  <Text style={styles.sheetTitle}>{selected.name}</Text>
                  <Text style={styles.sheetSub}>
                    {stepLabel(selected.step)} · {selected.subtype}
                    {selected.size ? ` · talla ${selected.size}` : ""}
                  </Text>
                  <Text style={styles.sheetAttrs}>
                    {[
                      selected.attributes.colorPrimary,
                      selected.attributes.material,
                      selected.attributes.formality,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </>
              )}

              {editing ? (
                <Pressable
                  disabled={editSaving}
                  onPress={() => void saveEdit()}
                  style={({ pressed }) => [styles.editSave, pressed && styles.pressed]}
                >
                  <Text style={styles.editSaveText}>{editSaving ? "Guardando…" : "Guardar cambios"}</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => beginEdit(selected)}
                  style={({ pressed }) => [styles.editSave, pressed && styles.pressed]}
                >
                  <Text style={styles.editSaveText}>Editar</Text>
                </Pressable>
              )}

              {selected.starter ? (
                <Pressable
                  onPress={() => setPendingKeep(selected)}
                  style={({ pressed }) => [styles.sheetBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.sheetBtnText}>Conservar</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => void toggleDirty()}
                  style={({ pressed }) => [styles.sheetBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.sheetBtnText}>{selected.dirty ? "Sacar de sucia" : "Sucia"}</Text>
                </Pressable>
              )}

              <Pressable
                onPress={() => confirmDelete()}
                style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
              >
                <Text style={styles.deleteText}>Borrar prenda</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setEditing(false);
                  setSelected(null);
                }}
                style={styles.closeBtn}
              >
                <Text style={styles.closeText}>Cerrar</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>

      <Modal
        visible={Boolean(pendingDelete)}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingDelete(null)}
      >
        <View style={styles.confirmRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPendingDelete(null)} />
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Borrar prenda</Text>
            <Text style={styles.confirmBody}>¿Eliminar “{pendingDelete?.name}”?</Text>
            <View style={styles.confirmActions}>
              <Pressable
                onPress={() => setPendingDelete(null)}
                style={({ pressed }) => [styles.confirmCancel, pressed && styles.pressed]}
              >
                <Text style={styles.confirmCancelText}>Cancelar</Text>
              </Pressable>
              <Pressable
                onPress={() => void confirmPendingDelete()}
                style={({ pressed }) => [styles.confirmDelete, pressed && styles.pressed]}
              >
                <Text style={styles.confirmDeleteText}>Borrar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={trialOpen} transparent animationType="fade" onRequestClose={() => setTrialOpen(false)}>
        <View style={styles.confirmRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setTrialOpen(false)} />
          <View style={styles.trialCard}>
            <Text style={styles.confirmTitle}>Quitar pruebas</Text>
            <Text style={styles.confirmBody}>
              Se borran todas. Si tienes alguna, consérvala antes.
            </Text>
            <ScrollView style={styles.trialList} contentContainerStyle={styles.trialListContent}>
              {trials.map((item) => (
                <View key={item.id} style={styles.trialRow}>
                  <GarmentPhoto uri={item.imageUri} style={styles.trialPhoto} />
                  <View style={styles.trialMeta}>
                    <Text style={styles.trialName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.trialSub} numberOfLines={1}>
                      {stepLabel(item.step)} · {item.subtype}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={styles.trialActions}>
              <Pressable
                onPress={() => setTrialOpen(false)}
                style={({ pressed }) => [styles.trialReview, pressed && styles.pressed]}
              >
                <Text style={styles.trialReviewText}>Última revisión</Text>
              </Pressable>
              <Pressable
                disabled={wipingTrials}
                onPress={() => {
                  setWipingTrials(true);
                  deleteStarterGarments()
                    .then((next) => {
                      setItems(next);
                      setSelected(null);
                      setTrialOpen(false);
                    })
                    .catch(() => Alert.alert("No se pudo borrar", "Inténtalo de nuevo."))
                    .finally(() => setWipingTrials(false));
                }}
                style={({ pressed }) => [styles.trialWipe, pressed && styles.pressed]}
              >
                <Text style={styles.trialWipeText}>{wipingTrials ? "Borrando…" : "Borrar todas"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(pendingKeep)}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingKeep(null)}
      >
        <View style={styles.confirmRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPendingKeep(null)} />
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Conservar</Text>
            <Text style={styles.confirmBody}>¿Guardar “{pendingKeep?.name}” como tuya?</Text>
            <View style={styles.confirmActions}>
              <Pressable
                onPress={() => setPendingKeep(null)}
                style={({ pressed }) => [styles.confirmCancel, pressed && styles.pressed]}
              >
                <Text style={styles.confirmCancelText}>Cancelar</Text>
              </Pressable>
              <Pressable
                onPress={() => void confirmKeep()}
                style={({ pressed }) => [styles.confirmKeep, pressed && styles.pressed]}
              >
                <Text style={styles.confirmKeepText}>Conservar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  column: {
    flex: 1,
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
  topBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  menuSide: {
    minWidth: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  brand: {
    width: 118,
    height: 22,
  },
  brandDark: {
    tintColor: "#000000",
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 14,
  },
  title: {
    ...type.title2,
  },
  subtitle: {
    ...type.callout,
    marginTop: -6,
  },
  disclaimer: {
    gap: 6,
    padding: 14,
    borderRadius: radius.group,
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
  },
  disclaimerTitle: {
    ...type.headline,
  },
  disclaimerBody: {
    ...type.callout,
    color: colors.label,
  },
  newBtn: {
    height: 58,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: colors.label,
    alignItems: "center",
    justifyContent: "center",
  },
  newBtnText: {
    ...type.headline,
    color: colors.bg,
    letterSpacing: 1.2,
  },
  laundryBtn: {
    height: 58,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  laundryBtnText: {
    ...type.headline,
    letterSpacing: 0.4,
  },
  filters: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
  },
  filterChipOn: {
    backgroundColor: colors.label,
    borderColor: colors.label,
  },
  filterText: {
    ...type.footnote,
    fontWeight: "600",
    color: colors.secondary,
  },
  filterTextOn: {
    color: colors.bg,
  },
  empty: {
    marginTop: 8,
    padding: 18,
    borderRadius: radius.group,
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    gap: 8,
  },
  emptyTitle: {
    ...type.headline,
  },
  emptyBody: {
    ...type.callout,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  card: {
    width: "47%",
    borderRadius: radius.group,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  photoWrap: {
    position: "relative",
  },
  photo: {
    width: "100%",
    aspectRatio: 0.85,
    backgroundColor: colors.surfaceRaised,
  },
  cornerStack: {
    position: "absolute",
    top: 8,
    right: 8,
    alignItems: "flex-end",
    gap: 6,
  },
  deleteCorner: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(0,0,0,0.72)",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(0,0,0,0.72)",
  },
  badgeText: {
    ...type.caption,
    color: colors.label,
    fontWeight: "700",
  },
  cardMeta: {
    padding: 10,
    gap: 2,
  },
  cardName: {
    ...type.headline,
    fontSize: 15,
  },
  cardSub: {
    ...type.caption,
  },
  dirtyBtn: {
    marginHorizontal: 10,
    marginBottom: 10,
    height: 36,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: colors.label,
    alignItems: "center",
    justifyContent: "center",
  },
  dirtyBtnOn: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  dirtyBtnText: {
    ...type.headline,
    fontSize: 13,
    color: colors.bg,
  },
  dirtyBtnTextOn: {
    color: colors.label,
  },
  confirmRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 28,
  },
  confirmCard: {
    width: "100%",
    maxWidth: 340,
    borderRadius: 18,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.separator,
    padding: 18,
    gap: 12,
  },
  confirmTitle: {
    ...type.title2,
    fontSize: 20,
  },
  confirmBody: {
    ...type.callout,
    color: colors.label,
  },
  confirmActions: {
    flexDirection: "row",
    gap: 10,
  },
  confirmCancel: {
    flex: 1,
    height: 46,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  },
  confirmCancelText: {
    ...type.headline,
  },
  confirmDelete: {
    flex: 1,
    height: 46,
    borderRadius: radius.control,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.danger,
  },
  confirmKeep: {
    flex: 1,
    height: 46,
    borderRadius: radius.control,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.label,
  },
  confirmKeepText: {
    ...type.headline,
    color: colors.bg,
  },
  confirmDeleteText: {
    ...type.headline,
    color: "#FFFFFF",
  },
  pressed: {
    opacity: 0.85,
  },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 14,
    gap: 10,
  },
  sheetPhoto: {
    width: "100%",
    height: 220,
    borderRadius: radius.group,
    borderCurve: "continuous",
    backgroundColor: colors.surfaceRaised,
  },
  sheetTitle: {
    ...type.title2,
    fontSize: 20,
  },
  sheetSub: {
    ...type.callout,
    marginTop: -4,
  },
  sheetAttrs: {
    ...type.footnote,
    color: colors.label,
  },
  editScroll: {
    maxHeight: 280,
  },
  editForm: {
    gap: 16,
    paddingBottom: 4,
  },
  editSection: {
    gap: 8,
  },
  fieldLabel: {
    ...type.footnote,
    fontWeight: "600",
    color: colors.secondary,
  },
  fieldHint: {
    ...type.caption,
    marginTop: -2,
  },
  fieldInput: {
    ...type.body,
    height: 48,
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
  editSave: {
    height: 46,
    borderRadius: radius.control,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.label,
  },
  editSaveText: {
    ...type.headline,
    color: colors.bg,
  },
  sheetBtn: {
    height: 46,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  },
  sheetBtnText: {
    ...type.headline,
  },
  awayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  awayInput: {
    width: 72,
    height: 46,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surfaceRaised,
    color: colors.label,
    textAlign: "center",
    ...type.body,
  },
  awayBtn: {
    flex: 1,
    height: 46,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: colors.label,
    alignItems: "center",
    justifyContent: "center",
  },
  awayBtnText: {
    ...type.headline,
    color: colors.bg,
  },
  awayClear: {
    height: 46,
    paddingHorizontal: 12,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    alignItems: "center",
    justifyContent: "center",
  },
  awayClearText: {
    ...type.footnote,
    fontWeight: "600",
    color: colors.label,
  },
  deleteBtn: {
    height: 46,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(255,69,58,0.4)",
    backgroundColor: "rgba(255,69,58,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteText: {
    ...type.headline,
    color: colors.danger,
  },
  closeBtn: {
    alignItems: "center",
    paddingVertical: 6,
  },
  closeText: {
    ...type.headline,
    color: colors.link,
  },
  trialBtn: {
    height: 48,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(255,69,58,0.4)",
    backgroundColor: "rgba(255,69,58,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  trialBtnText: {
    ...type.headline,
    color: colors.danger,
  },
  trialCard: {
    width: "100%",
    maxWidth: 360,
    maxHeight: "82%",
    borderRadius: 18,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.separator,
    padding: 18,
    gap: 12,
  },
  trialActions: {
    gap: 10,
    flexShrink: 0,
  },
  trialReview: {
    height: 48,
    borderRadius: radius.control,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  trialReviewText: {
    ...type.headline,
    color: colors.label,
  },
  trialWipe: {
    height: 48,
    borderRadius: radius.control,
    borderCurve: "continuous",
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  trialWipeText: {
    ...type.headline,
    color: "#FFFFFF",
  },
  trialList: {
    flexShrink: 1,
    maxHeight: 280,
  },
  trialListContent: {
    gap: 10,
  },
  trialRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  trialPhoto: {
    width: 52,
    height: 64,
    borderRadius: 8,
    backgroundColor: colors.surfaceRaised,
  },
  trialMeta: {
    flex: 1,
    gap: 2,
  },
  trialName: {
    ...type.headline,
  },
  trialSub: {
    ...type.footnote,
  },
}));
