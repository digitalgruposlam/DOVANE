import { useTheme } from "../theme/ThemeContext";
import { useCallback, useState } from "react";
import {
  Image,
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
  readSavedOutfits,
  SavedOutfit,
} from "../outfit/savedOutfits";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "MyOutfits">;

export default function MyOutfitsView({ navigation }: Props) {
  useTheme();
  const insets = useSafeAreaInsets();
  const [outfits, setOutfits] = useState<SavedOutfit[]>([]);
  const [booting, setBooting] = useState(true);
  const [planning, setPlanning] = useState<SavedOutfit | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const list = await readSavedOutfits();
    setOutfits(list);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      readSavedOutfits()
        .then((list) => {
          if (alive) setOutfits(list);
        })
        .catch(() => {
          if (alive) setOutfits([]);
        })
        .finally(() => {
          if (alive) setBooting(false);
        });
      return () => {
        alive = false;
      };
    }, []),
  );

  async function applyPlan(day: PlanDayOption) {
    if (!planning || busy) return;
    setBusy(true);
    try {
      await planSavedOutfit({
        id: planning.id,
        plannedDate: day.date,
        plannedLabel: day.label,
      });
      await reload();
      setPlanning(null);
    } finally {
      setBusy(false);
    }
  }

  async function removePlan() {
    if (!planning || busy) return;
    setBusy(true);
    try {
      await clearOutfitPlan(planning.id);
      await reload();
      setPlanning(null);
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
        <Text style={styles.topTitle}>Mis outfits</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 24) }]}
        showsVerticalScrollIndicator={false}
      >
        {booting ? (
          <ListSkeleton />
        ) : outfits.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Aún no hay outfits</Text>
            <Text style={styles.emptyBody}>Guarda un look y aparece aquí.</Text>
          </View>
        ) : (
          outfits.map((outfit) => {
            const planned = Boolean(outfit.plannedDate);
            return (
              <View key={outfit.id} style={styles.card}>
                <View style={styles.cardHead}>
                  <Text style={styles.cardTitle}>{outfit.title}</Text>
                  <Text style={[styles.cardMeta, planned && styles.cardMetaOn]}>
                    {planned ? outfit.plannedLabel || outfit.plannedDate : "Sin plan"}
                    {" · "}
                    {outfit.source === "vane" ? "VANE" : "Manual"}
                  </Text>
                </View>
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
                  style={({ pressed }) => [styles.planBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.planBtnText}>{planned ? "Editar plan" : "Planificar"}</Text>
                </Pressable>
              </View>
            );
          })
        )}
      </ScrollView>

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
    empty: {
      marginTop: 40,
      padding: 20,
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
      gap: 2,
    },
    cardTitle: {
      ...type.headline,
    },
    cardMeta: {
      ...type.footnote,
      color: colors.secondary,
    },
    cardMetaOn: {
      color: colors.label,
      fontWeight: "600",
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
    planBtn: {
      height: 42,
      borderRadius: radius.control,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surfaceRaised,
      alignItems: "center",
      justifyContent: "center",
    },
    planBtnText: {
      ...type.headline,
      fontSize: 15,
    },
    pressed: {
      opacity: 0.82,
    },
  }),
);
