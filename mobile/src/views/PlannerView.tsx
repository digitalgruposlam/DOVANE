import { useTheme } from "../theme/ThemeContext";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ListSkeleton } from "../components/ClosetSkeleton";
import { PlanOutfitModal } from "../components/PlanOutfitModal";
import { RootStackParamList } from "../navigation/types";
import { PlanDayOption } from "../outfit/planDays";
import {
  clearOutfitPlan,
  planSavedOutfit,
  readPlannedOutfits,
  readSavedOutfits,
  SavedOutfit,
} from "../outfit/savedOutfits";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "Planner">;

function todayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function PlannerView({ navigation }: Props) {
  useTheme();
  const insets = useSafeAreaInsets();
  const [outfits, setOutfits] = useState<SavedOutfit[]>([]);
  const [library, setLibrary] = useState<SavedOutfit[]>([]);
  const [booting, setBooting] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [planning, setPlanning] = useState<SavedOutfit | null>(null);
  const [busy, setBusy] = useState(false);
  const today = todayKey();
  const headerOpacity = useRef(new Animated.Value(0)).current;
  const headerY = useRef(new Animated.Value(18)).current;
  const cardAnims = useRef<Animated.Value[]>([]).current;

  const unplanned = useMemo(
    () => library.filter((entry) => !entry.plannedDate),
    [library],
  );

  const playEnter = useCallback(
    (count: number) => {
      while (cardAnims.length < count) {
        cardAnims.push(new Animated.Value(0));
      }
      cardAnims.forEach((anim, index) => {
        if (index < count) anim.setValue(0);
      });

      headerOpacity.setValue(0);
      headerY.setValue(18);

      Animated.parallel([
        Animated.timing(headerOpacity, {
          toValue: 1,
          duration: 320,
          useNativeDriver: true,
        }),
        Animated.spring(headerY, {
          toValue: 0,
          friction: 8,
          tension: 90,
          useNativeDriver: true,
        }),
      ]).start();

      if (count > 0) {
        Animated.stagger(
          70,
          cardAnims.slice(0, count).map((anim) =>
            Animated.spring(anim, {
              toValue: 1,
              friction: 7,
              tension: 90,
              useNativeDriver: true,
            }),
          ),
        ).start();
      }
    },
    [cardAnims, headerOpacity, headerY],
  );

  const reload = useCallback(async () => {
    const [planned, all] = await Promise.all([readPlannedOutfits(), readSavedOutfits()]);
    setOutfits(planned);
    setLibrary(all);
    playEnter(planned.length);
  }, [playEnter]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      reload()
        .catch(() => {
          if (!alive) return;
          setOutfits([]);
          setLibrary([]);
        })
        .finally(() => {
          if (alive) setBooting(false);
        });
      return () => {
        alive = false;
      };
    }, [reload]),
  );

  useEffect(() => {
    if (outfits.length === 0) playEnter(0);
  }, [outfits.length, playEnter]);

  async function applyPlan(day: PlanDayOption) {
    if (!planning || busy) return;
    setBusy(true);
    try {
      await planSavedOutfit({
        id: planning.id,
        plannedDate: day.date,
        plannedLabel: day.label,
      });
      setPlanning(null);
      setPickerOpen(false);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function removePlan() {
    if (!planning || busy) return;
    setBusy(true);
    try {
      await clearOutfitPlan(planning.id);
      setPlanning(null);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable hitSlop={10} onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>Planificador</Text>
        <Pressable
          hitSlop={8}
          onPress={() => setPickerOpen(true)}
          style={styles.addBtn}
          accessibilityLabel="Agregar outfit"
        >
          <Text style={styles.addMark}>+</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 24) }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.Text
          style={[
            styles.subtitle,
            {
              opacity: headerOpacity,
              transform: [{ translateY: headerY }],
            },
          ]}
        >
          Próximos primero.
        </Animated.Text>

        {booting ? (
          <ListSkeleton />
        ) : outfits.length === 0 ? (
          <Animated.View
            style={[
              styles.empty,
              {
                opacity: headerOpacity,
                transform: [{ translateY: headerY }],
              },
            ]}
          >
            <Text style={styles.emptyTitle}>Sin planes</Text>
            <Text style={styles.emptyBody}>Toca + para agregar un outfit.</Text>
            <Pressable
              onPress={() => setPickerOpen(true)}
              style={({ pressed }) => [styles.emptyBtn, pressed && styles.pressed]}
            >
              <Text style={styles.emptyBtnText}>Agregar outfit</Text>
            </Pressable>
          </Animated.View>
        ) : (
          outfits.map((outfit, index) => {
            const past = Boolean(outfit.plannedDate && outfit.plannedDate < today);
            const anim = cardAnims[index] ?? new Animated.Value(1);
            return (
              <Animated.View
                key={outfit.id}
                style={[
                  styles.card,
                  {
                    opacity: anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, past ? 0.55 : 1],
                    }),
                    transform: [
                      {
                        translateY: anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [22, 0],
                        }),
                      },
                      {
                        scale: anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.96, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={styles.cardHead}>
                  <Text style={styles.dayLabel}>{outfit.plannedLabel ?? outfit.plannedDate}</Text>
                  <Text style={styles.cardMeta}>
                    {past ? "Pasado" : outfit.source === "vane" ? "VANE" : "Manual"}
                  </Text>
                </View>
                <Text style={styles.cardTitle}>{outfit.title}</Text>
                <View style={styles.thumbs}>
                  {outfit.items.slice(0, 4).map((item) => (
                    <Image
                      key={item.id}
                      source={{ uri: item.imageUri }}
                      style={styles.thumb}
                      resizeMode="cover"
                    />
                  ))}
                </View>
                <Text style={styles.names} numberOfLines={2}>
                  {outfit.items.map((item) => item.name).join(" · ")}
                </Text>
                <Pressable
                  onPress={() => setPlanning(outfit)}
                  style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.editBtnText}>Editar plan</Text>
                </Pressable>
              </Animated.View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.pickerRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPickerOpen(false)} />
          <View style={[styles.pickerCard, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Text style={styles.pickerTitle}>Agregar al plan</Text>
            <Text style={styles.pickerBody}>
              {unplanned.length ? "Elige un outfit sin plan." : "No hay outfits sin plan."}
            </Text>
            <ScrollView style={styles.pickerList} showsVerticalScrollIndicator={false}>
              {unplanned.length === 0 ? (
                <Pressable
                  onPress={() => {
                    setPickerOpen(false);
                    navigation.navigate("MyOutfits");
                  }}
                  style={({ pressed }) => [styles.pickerRow, pressed && styles.pressed]}
                >
                  <Text style={styles.pickerRowTitle}>Ir a Mis outfits</Text>
                </Pressable>
              ) : (
                unplanned.map((outfit) => (
                  <Pressable
                    key={outfit.id}
                    onPress={() => {
                      setPickerOpen(false);
                      setPlanning(outfit);
                    }}
                    style={({ pressed }) => [styles.pickerRow, pressed && styles.pressed]}
                  >
                    <View style={styles.pickerThumbs}>
                      {outfit.items.slice(0, 3).map((item) => (
                        <Image
                          key={item.id}
                          source={{ uri: item.imageUri }}
                          style={styles.pickerThumb}
                          resizeMode="cover"
                        />
                      ))}
                    </View>
                    <View style={styles.pickerMeta}>
                      <Text style={styles.pickerRowTitle} numberOfLines={1}>
                        {outfit.title}
                      </Text>
                      <Text style={styles.pickerRowSub} numberOfLines={1}>
                        {outfit.source === "vane" ? "VANE" : "Manual"} · {outfit.items.length} prendas
                      </Text>
                    </View>
                  </Pressable>
                ))
              )}
            </ScrollView>
            <Pressable onPress={() => setPickerOpen(false)} style={styles.pickerClose}>
              <Text style={styles.pickerCloseText}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <PlanOutfitModal
        visible={Boolean(planning)}
        onSkip={() => setPlanning(null)}
        onPlan={(day) => void applyPlan(day)}
        onClear={planning?.plannedDate ? () => void removePlan() : undefined}
        title={planning?.plannedDate ? "Cambiar día" : "Planificar"}
        subtitle={planning?.title || "Elige el día."}
        skipLabel="Cerrar"
        primaryLabel={planning?.plannedDate ? "Guardar" : "Planificar"}
        initialDate={planning?.plannedDate}
      />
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
    addBtn: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    addMark: {
      color: colors.label,
      fontSize: 28,
      lineHeight: 30,
      fontWeight: "500",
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
    subtitle: {
      ...type.callout,
      marginBottom: 4,
      color: colors.secondary,
    },
    empty: {
      marginTop: 24,
      padding: 20,
      borderRadius: radius.group,
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surface,
      gap: 10,
    },
    emptyTitle: {
      ...type.headline,
    },
    emptyBody: {
      ...type.callout,
      color: colors.secondary,
    },
    emptyBtn: {
      marginTop: 4,
      height: 44,
      borderRadius: radius.control,
      backgroundColor: colors.label,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyBtnText: {
      ...type.headline,
      color: colors.bg,
    },
    card: {
      borderRadius: radius.group,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surface,
      padding: 14,
      gap: 10,
    },
    cardHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    dayLabel: {
      ...type.footnote,
      fontWeight: "700",
      letterSpacing: 0.6,
      color: colors.label,
      textTransform: "uppercase",
    },
    cardMeta: {
      ...type.footnote,
      color: colors.secondary,
    },
    cardTitle: {
      ...type.headline,
    },
    thumbs: {
      flexDirection: "row",
      gap: 8,
    },
    thumb: {
      width: 64,
      height: 78,
      borderRadius: 10,
      backgroundColor: colors.surfaceRaised,
    },
    names: {
      ...type.footnote,
      color: colors.secondary,
    },
    editBtn: {
      height: 40,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surfaceRaised,
      alignItems: "center",
      justifyContent: "center",
    },
    editBtnText: {
      ...type.headline,
      fontSize: 14,
    },
    pickerRoot: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.55)",
    },
    pickerCard: {
      maxHeight: "78%",
      backgroundColor: colors.surface,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingTop: 18,
      paddingHorizontal: 18,
      gap: 10,
    },
    pickerTitle: {
      ...type.title2,
      fontSize: 20,
    },
    pickerBody: {
      ...type.footnote,
      color: colors.secondary,
    },
    pickerList: {
      maxHeight: 360,
    },
    pickerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.separator,
    },
    pickerThumbs: {
      flexDirection: "row",
      gap: 4,
    },
    pickerThumb: {
      width: 36,
      height: 44,
      borderRadius: 6,
      backgroundColor: colors.surfaceRaised,
    },
    pickerMeta: {
      flex: 1,
      gap: 2,
    },
    pickerRowTitle: {
      ...type.headline,
    },
    pickerRowSub: {
      ...type.footnote,
      color: colors.secondary,
    },
    pickerClose: {
      alignItems: "center",
      paddingVertical: 10,
    },
    pickerCloseText: {
      ...type.headline,
      color: colors.link,
    },
    pressed: {
      opacity: 0.82,
    },
  }),
);
