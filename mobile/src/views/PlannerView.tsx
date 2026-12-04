import { useTheme } from "../theme/ThemeContext";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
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
import { RootStackParamList } from "../navigation/types";
import { readPlannedOutfits, SavedOutfit } from "../outfit/savedOutfits";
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
  const today = todayKey();
  const headerOpacity = useRef(new Animated.Value(0)).current;
  const headerY = useRef(new Animated.Value(18)).current;
  const cardAnims = useRef<Animated.Value[]>([]).current;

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

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      readPlannedOutfits().then((list) => {
        if (!alive) return;
        setOutfits(list);
        playEnter(list.length);
      });
      return () => {
        alive = false;
      };
    }, [playEnter]),
  );

  useEffect(() => {
    if (outfits.length === 0) {
      playEnter(0);
    }
  }, [outfits.length, playEnter]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable hitSlop={10} onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>Planificador</Text>
        <View style={styles.backBtn} />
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
          Outfits planificados del próximo al más lejano.
        </Animated.Text>

        {outfits.length === 0 ? (
          <Animated.View
            style={[
              styles.empty,
              {
                opacity: headerOpacity,
                transform: [{ translateY: headerY }],
              },
            ]}
          >
            <Text style={styles.emptyTitle}>Sin looks planificados</Text>
            <Text style={styles.emptyBody}>
              Cuando guardes un outfit y elijas un día, aparece aquí en orden.
            </Text>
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
                  <Text style={styles.dayLabel}>
                    {outfit.plannedLabel ?? outfit.plannedDate}
                  </Text>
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
              </Animated.View>
            );
          })
        )}
      </ScrollView>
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
    paddingTop: 8,
    gap: 14,
  },
  subtitle: {
    ...type.callout,
    marginBottom: 4,
  },
  empty: {
    marginTop: 24,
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
}));
