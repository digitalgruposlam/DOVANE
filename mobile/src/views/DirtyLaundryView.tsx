import { useCallback, useRef, useState } from "react";
import { Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeContext";
import { ClosetSkeleton } from "../components/ClosetSkeleton";
import { GarmentPhoto } from "../components/GarmentPhoto";
import { TrashIcon } from "../components/TabIcons";
import { RootStackParamList } from "../navigation/types";
import {
  deleteGarment,
  LAUNDRY_MAX_DAYS,
  laundryDaysLeft,
  laundryHoldLabel,
  LaundryHoldDays,
  markGarmentDirty,
  readClosetSettings,
  readUserWardrobe,
  setLaundryHoldDays,
  stepLabel,
  StoredGarment,
} from "../outfit/userWardrobe";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "DirtyLaundry">;

function holdIndex(days: LaundryHoldDays) {
  if (days == null) return LAUNDRY_MAX_DAYS;
  return Math.max(0, Math.min(LAUNDRY_MAX_DAYS - 1, days - 1));
}

const MANUAL_WIDTH = 84;

function holdFromIndex(index: number): LaundryHoldDays {
  if (index >= LAUNDRY_MAX_DAYS) return null;
  return index + 1;
}

function indexFromX(x: number, width: number) {
  const track = Math.max(1, width - MANUAL_WIDTH);
  if (x >= track) return LAUNDRY_MAX_DAYS;
  const ratio = Math.max(0, Math.min(1, x / track));
  return Math.round(ratio * (LAUNDRY_MAX_DAYS - 1));
}

function LaundryDaysSlider({
  value,
  onChange,
}: {
  value: LaundryHoldDays;
  onChange: (next: LaundryHoldDays) => void;
}) {
  const widthRef = useRef(1);
  const pageRef = useRef(0);
  const rowRef = useRef<View>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [index, setIndex] = useState(holdIndex(value));
  const [dragging, setDragging] = useState(false);

  const measureRow = useCallback(() => {
    rowRef.current?.measure((_x, _y, width, _h, pageX) => {
      if (width > 0) widthRef.current = width;
      pageRef.current = pageX;
    });
  }, []);

  const pick = useCallback((pageX: number, locationX: number, commit: boolean) => {
    const local = pageRef.current ? pageX - pageRef.current : locationX;
    const next = indexFromX(local, widthRef.current);
    setIndex(next);
    if (commit) onChangeRef.current(holdFromIndex(next));
  }, []);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        setDragging(true);
        pick(event.nativeEvent.pageX, event.nativeEvent.locationX, false);
      },
      onPanResponderMove: (event) => {
        pick(event.nativeEvent.pageX, event.nativeEvent.locationX, false);
      },
      onPanResponderRelease: (event) => {
        setDragging(false);
        pick(event.nativeEvent.pageX, event.nativeEvent.locationX, true);
      },
      onPanResponderTerminate: (event) => {
        setDragging(false);
        pick(event.nativeEvent.pageX, event.nativeEvent.locationX, true);
      },
    }),
  ).current;

  const shown = dragging ? holdFromIndex(index) : value;
  const shownIndex = dragging ? index : holdIndex(value);
  const manual = shown == null;
  const dayPos = manual ? 1 : shownIndex / (LAUNDRY_MAX_DAYS - 1);

  return (
    <View style={styles.sliderBlock}>
      <Text style={styles.sliderValue}>{laundryHoldLabel(shown)}</Text>
      <Text style={styles.sliderHint}>{manual ? "Manual: la sacas tú." : "Días hasta que vuelva sola."}</Text>
      <View
        ref={rowRef}
        style={styles.sliderRow}
        onLayout={(event) => {
          widthRef.current = event.nativeEvent.layout.width;
          measureRow();
        }}
        {...pan.panHandlers}
      >
        <View style={styles.track}>
          <View style={[styles.trackFill, { width: `${dayPos * 100}%` }]} />
          <View style={[styles.thumb, { left: `${dayPos * 100}%` }]} />
        </View>
        <View style={[styles.manualBtn, manual && styles.manualBtnOn]}>
          <Text style={[styles.manualBtnText, manual && styles.manualBtnTextOn]}>Manual</Text>
        </View>
      </View>
      <View style={styles.sliderEnds}>
        <Text style={styles.sliderEnd}>1 día</Text>
        <Text style={styles.sliderEnd}>10 días</Text>
      </View>
    </View>
  );
}

export default function DirtyLaundryView({ navigation }: Props) {
  useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<StoredGarment[]>([]);
  const [booting, setBooting] = useState(true);
  const [holdDays, setHoldDays] = useState<LaundryHoldDays>(2);
  const [pendingDelete, setPendingDelete] = useState<StoredGarment | null>(null);
  const [sliderLock, setSliderLock] = useState(false);

  const reload = useCallback(() => {
    let alive = true;
    Promise.all([readUserWardrobe(), readClosetSettings()])
      .then(([list, settings]) => {
        if (!alive) return;
        setItems(list.filter((item) => item.dirty));
        setHoldDays(settings.laundryHoldDays);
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

  async function changeHoldDays(days: LaundryHoldDays) {
    setHoldDays(days);
    const list = await setLaundryHoldDays(days);
    setItems(list.filter((item) => item.dirty));
  }

  async function takeOut(item: StoredGarment) {
    await markGarmentDirty(item.id, false);
    setItems((current) => current.filter((entry) => entry.id !== item.id));
  }

  async function confirmPendingDelete() {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    setPendingDelete(null);
    await deleteGarment(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable hitSlop={10} onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>Ropa sucia</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 28) }]}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!sliderLock}
      >
        <Text style={styles.body}>No entra en recomendaciones.</Text>

        <View
          onTouchStart={() => setSliderLock(true)}
          onTouchEnd={() => setSliderLock(false)}
          onTouchCancel={() => setSliderLock(false)}
        >
          <LaundryDaysSlider value={holdDays} onChange={(days) => void changeHoldDays(days)} />
        </View>

        <Pressable
          onPress={() => navigation.navigate("AddGarment", { dirty: true })}
          style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
        >
          <Text style={styles.addBtnText}>Agregar ropa sucia</Text>
        </Pressable>

        {booting ? (
          <ClosetSkeleton />
        ) : items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Vacío</Text>
            <Text style={styles.emptyBody}>Márcala sucia en el armario o agrégala aquí.</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {items.map((item) => {
              const left = laundryDaysLeft(item, holdDays);
              return (
                <View key={item.id} style={styles.card}>
                  <View style={styles.photoWrap}>
                    <GarmentPhoto uri={item.imageUri} style={styles.photo} />
                    <Pressable
                      accessibilityLabel="Borrar prenda"
                      onPress={() => setPendingDelete(item)}
                      style={({ pressed }) => [styles.deleteCorner, pressed && styles.pressed]}
                    >
                      <TrashIcon size={15} color="#FFFFFF" />
                    </Pressable>
                  </View>
                  <View style={styles.cardMeta}>
                    <Text style={styles.cardName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.cardSub} numberOfLines={1}>
                      {stepLabel(item.step)} · {holdDays == null ? "Manual" : left > 0 ? `${left}d` : "Hoy"}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => void takeOut(item)}
                    style={({ pressed }) => [styles.outBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.outBtnText}>Sacar</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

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
            <Text style={styles.confirmBody}>
              ¿Eliminar “{pendingDelete?.name}” del armario? Esta acción no se puede deshacer.
            </Text>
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
    </View>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      maxWidth: 430,
      width: "100%",
      alignSelf: "center",
    },
    topBar: {
      height: 48,
      paddingHorizontal: 8,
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
      lineHeight: 36,
      marginTop: -4,
    },
    topTitle: {
      ...type.headline,
    },
    scroll: {
      paddingHorizontal: 20,
      paddingTop: 8,
      gap: 14,
    },
    body: {
      ...type.callout,
    },
    sliderBlock: {
      gap: 8,
    },
    sliderValue: {
      ...type.title2,
      fontSize: 28,
    },
    sliderHint: {
      ...type.footnote,
    },
    sliderRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      height: 44,
    },
    track: {
      flex: 1,
      height: 8,
      borderRadius: 8,
      backgroundColor: colors.separator,
      justifyContent: "center",
    },
    trackFill: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      borderRadius: 8,
      backgroundColor: colors.label,
    },
    manualBtn: {
      width: MANUAL_WIDTH - 8,
      height: 36,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    manualBtnOn: {
      backgroundColor: colors.label,
      borderColor: colors.label,
    },
    manualBtnText: {
      ...type.footnote,
      fontWeight: "700",
      color: colors.label,
    },
    manualBtnTextOn: {
      color: colors.bg,
    },
    thumb: {
      position: "absolute",
      width: 26,
      height: 26,
      marginLeft: -13,
      borderRadius: 13,
      backgroundColor: colors.label,
      borderWidth: 3,
      borderColor: colors.bg,
    },
    sliderEnds: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginRight: MANUAL_WIDTH,
    },
    sliderEnd: {
      ...type.caption,
      color: colors.secondary,
    },
    addBtn: {
      height: 52,
      borderRadius: radius.control,
      borderCurve: "continuous",
      backgroundColor: colors.label,
      alignItems: "center",
      justifyContent: "center",
    },
    addBtnText: {
      ...type.headline,
      color: colors.bg,
    },
    empty: {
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
    deleteCorner: {
      position: "absolute",
      top: 8,
      right: 8,
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: "rgba(0,0,0,0.72)",
      alignItems: "center",
      justifyContent: "center",
    },
    cardMeta: {
      paddingHorizontal: 10,
      paddingTop: 10,
      gap: 2,
    },
    cardName: {
      ...type.headline,
      fontSize: 15,
    },
    cardSub: {
      ...type.caption,
    },
    outBtn: {
      margin: 10,
      height: 36,
      borderRadius: radius.control,
      borderCurve: "continuous",
      backgroundColor: colors.label,
      alignItems: "center",
      justifyContent: "center",
    },
    outBtnText: {
      ...type.headline,
      fontSize: 13,
      color: colors.bg,
    },
    pressed: {
      opacity: 0.85,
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
    confirmDeleteText: {
      ...type.headline,
      color: "#FFFFFF",
    },
  }),
);
