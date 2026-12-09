import { useTheme } from "../theme/ThemeContext";
import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClosetSkeleton } from "../components/ClosetSkeleton";
import { GarmentPhoto } from "../components/GarmentPhoto";
import { PillButton } from "../components/ScreenShell";
import { RootStackParamList } from "../navigation/types";
import { WARDROBE_STEPS, WardrobeItem } from "../outfit/wardrobe";
import { readAvailableWardrobe } from "../outfit/userWardrobe";
import { colors, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "ManualOutfitBuilder">;

type StepPicks = {
  arriba?: WardrobeItem;
  abajo?: WardrobeItem;
  calzado?: WardrobeItem;
  extras: WardrobeItem[];
};

export default function ManualOutfitBuilderView({ navigation }: Props) {
  useTheme();
  const insets = useSafeAreaInsets();
  const [stepIndex, setStepIndex] = useState(0);
  const [subtype, setSubtype] = useState("Todos");
  const [picks, setPicks] = useState<StepPicks>({ extras: [] });
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [booting, setBooting] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      readAvailableWardrobe()
        .then((list) => {
          if (!alive) return;
          setWardrobe(list);
        })
        .catch(() => {
          if (!alive) return;
          setWardrobe([]);
        })
        .finally(() => {
          if (alive) setBooting(false);
        });
      return () => {
        alive = false;
      };
    }, []),
  );

  const step = WARDROBE_STEPS[stepIndex];
  const isLast = stepIndex === WARDROBE_STEPS.length - 1;
  const isExtras = step.key === "extras";

  const items = useMemo(() => {
    const pool = wardrobe.filter((item) => item.step === step.key);
    if (subtype === "Todos") return pool;
    return pool.filter((item) => item.subtype === subtype);
  }, [step.key, subtype, wardrobe]);

  const selectedSingle =
    step.key === "arriba" || step.key === "abajo" || step.key === "calzado"
      ? picks[step.key]
      : undefined;
  const selectedExtras = picks.extras;
  const canContinue = step.required
    ? Boolean(selectedSingle)
    : true;

  function isSelected(item: WardrobeItem) {
    if (isExtras) return selectedExtras.some((entry) => entry.id === item.id);
    return selectedSingle?.id === item.id;
  }

  function selectItem(item: WardrobeItem) {
    if (isExtras) {
      setPicks((current) => {
        const exists = current.extras.some((entry) => entry.id === item.id);
        return {
          ...current,
          extras: exists
            ? current.extras.filter((entry) => entry.id !== item.id)
            : [...current.extras, item],
        };
      });
      return;
    }

    setPicks((current) => ({ ...current, [step.key]: item }));
  }

  function goNext(skipExtra = false) {
    const nextPicks = { ...picks, extras: [...picks.extras] };
    if (isExtras && skipExtra) {
      nextPicks.extras = [];
      setPicks(nextPicks);
    }

    if (!isLast) {
      setStepIndex((value) => value + 1);
      setSubtype("Todos");
      return;
    }

    const finalItems: WardrobeItem[] = [];
    for (const entry of WARDROBE_STEPS) {
      if (entry.key === "extras") {
        finalItems.push(...nextPicks.extras);
        continue;
      }
      const pick = nextPicks[entry.key];
      if (pick) finalItems.push(pick);
    }
    navigation.navigate("CreateOutfit", { builtItems: finalItems });
  }

  function goBack() {
    if (stepIndex === 0) {
      navigation.goBack();
      return;
    }
    setStepIndex((value) => value - 1);
    setSubtype("Todos");
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable hitSlop={10} onPress={goBack} style={styles.backBtn}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>Armar look</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.progress}>
        {WARDROBE_STEPS.map((entry, index) => (
          <View
            key={entry.key}
            style={[styles.dot, index <= stepIndex && styles.dotOn]}
          />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 18) + 110 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.kicker}>PASO {stepIndex + 1} DE {WARDROBE_STEPS.length}</Text>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.subtitle}>{step.subtitle}</Text>
        {isExtras && selectedExtras.length > 0 ? (
          <Text style={styles.selectedCount}>
            {selectedExtras.length} seleccionado{selectedExtras.length === 1 ? "" : "s"}
          </Text>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {step.subtypes.map((option) => {
            const active = subtype === option;
            return (
              <Pressable
                key={option}
                onPress={() => setSubtype(option)}
                style={[styles.filterChip, active && styles.filterChipOn]}
              >
                <Text style={[styles.filterText, active && styles.filterTextOn]}>{option}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {booting ? (
          <ClosetSkeleton />
        ) : (
          <>
            <View style={styles.grid}>
              {items.map((item) => {
                const active = isSelected(item);
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => selectItem(item)}
                    style={[styles.card, active && styles.cardOn]}
                  >
                    <GarmentPhoto uri={item.imageUri} style={styles.photo} />
                    <View style={styles.cardMeta}>
                      <Text style={styles.cardSubtype}>{item.subtype}</Text>
                      <Text style={styles.cardName} numberOfLines={1}>
                        {item.name}
                      </Text>
                    </View>
                    {active ? <View style={styles.check}><Text style={styles.checkText}>✓</Text></View> : null}
                  </Pressable>
                );
              })}
            </View>

            {items.length === 0 ? (
              <Text style={styles.empty}>No hay prendas de este tipo en tu armario.</Text>
            ) : null}
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {!step.required ? (
          <Pressable
            onPress={() => goNext(true)}
            style={({ pressed }) => [styles.omitBtn, pressed && styles.pressed]}
          >
            <Text style={styles.omitText}>Omitir</Text>
          </Pressable>
        ) : null}
        <PillButton
          label={isLast ? "Crear outfit" : "Continuar"}
          disabled={!canContinue}
          onPress={() => goNext(false)}
        />
      </View>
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
  progress: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    paddingBottom: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.separator,
  },
  dotOn: {
    width: 18,
    backgroundColor: colors.label,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 12,
  },
  kicker: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 1.1,
    color: colors.secondary,
  },
  title: {
    ...type.title2,
    fontSize: 28,
    lineHeight: 34,
  },
  subtitle: {
    ...type.callout,
  },
  selectedCount: {
    ...type.footnote,
    color: colors.label,
    fontWeight: "600",
  },
  filters: {
    gap: 8,
    paddingVertical: 4,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
  },
  filterChipOn: {
    backgroundColor: colors.label,
    borderColor: colors.label,
  },
  filterText: {
    ...type.caption,
    color: colors.secondary,
    fontWeight: "600",
  },
  filterTextOn: {
    color: colors.bg,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  card: {
    width: "47.5%",
    borderRadius: 16,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  cardOn: {
    borderColor: colors.label,
  },
  photo: {
    width: "100%",
    height: 150,
    backgroundColor: colors.surfaceRaised,
  },
  cardMeta: {
    padding: 10,
    gap: 2,
  },
  cardSubtype: {
    ...type.caption,
    color: colors.secondary,
    fontWeight: "600",
  },
  cardName: {
    ...type.headline,
    fontSize: 15,
  },
  check: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.label,
    alignItems: "center",
    justifyContent: "center",
  },
  checkText: {
    color: colors.bg,
    fontWeight: "700",
    fontSize: 14,
  },
  empty: {
    ...type.callout,
    textAlign: "center",
    paddingVertical: 24,
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  omitBtn: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  omitText: {
    ...type.headline,
    color: colors.secondary,
    fontSize: 15,
  },
  pressed: {
    opacity: 0.7,
  },
}));
