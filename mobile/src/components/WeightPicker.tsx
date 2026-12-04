import { useTheme } from "../theme/ThemeContext";
import { useMemo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, type, liveStyles } from "../theme/ios";
import { NumberWheel } from "./NumberWheel";

export type WeightUnit = "kg" | "lb";

const KG_VALUES = Array.from({ length: 216 }, (_, i) => 35 + i); // 35..250
const G_VALUES = [0, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const LB_VALUES = Array.from({ length: 441 }, (_, i) => 77 + i); // ~35kg..250kg
const OZ_VALUES = Array.from({ length: 16 }, (_, i) => i); // 0..15 oz

type WeightPickerProps = {
  valueKg: number;
  onChange: (kg: number) => void;
};

function clampKg(kg: number) {
  return Math.min(250, Math.max(35, Math.round(kg * 10) / 10));
}

function splitKg(kg: number) {
  const safe = clampKg(kg);
  const whole = Math.floor(safe);
  const tenths = Math.round((safe - whole) * 10);
  const grams = Math.min(900, Math.max(0, tenths * 100));
  return { kg: whole, g: grams };
}

function joinKg(kg: number, g: number) {
  return clampKg(kg + g / 1000);
}

function splitLb(kg: number) {
  const totalLb = kg * 2.20462262;
  let lb = Math.floor(totalLb);
  let oz = Math.round((totalLb - lb) * 16);
  if (oz >= 16) {
    lb += 1;
    oz = 0;
  }
  lb = Math.min(LB_VALUES[LB_VALUES.length - 1], Math.max(LB_VALUES[0], lb));
  return { lb, oz: Math.min(15, Math.max(0, oz)) };
}

function joinLb(lb: number, oz: number) {
  return clampKg(lb / 2.20462262 + oz / 16 / 2.20462262);
}

export function WeightPicker({ valueKg, onChange }: WeightPickerProps) {
  useTheme();
  const [unit, setUnit] = useState<WeightUnit>("kg");
  const unitAnim = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  const metric = useMemo(() => splitKg(valueKg), [valueKg]);
  const imperial = useMemo(() => splitLb(valueKg), [valueKg]);

  function switchUnit(next: WeightUnit) {
    if (next === unit) return;
    setUnit(next);
    Animated.parallel([
      Animated.spring(unitAnim, {
        toValue: next === "kg" ? 0 : 1,
        useNativeDriver: true,
        friction: 7,
        tension: 120,
      }),
      Animated.sequence([
        Animated.spring(pulse, { toValue: 0.94, useNativeDriver: true, friction: 6, tension: 160 }),
        Animated.spring(pulse, { toValue: 1, useNativeDriver: true, friction: 6, tension: 140 }),
      ]),
    ]).start();
  }

  function bump(nextKg: number) {
    onChange(nextKg);
  }

  const highlightX = unitAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [4, 76],
  });

  const hero =
    unit === "kg"
      ? `${metric.kg}.${Math.round(metric.g / 100)}`
      : `${imperial.lb} lb ${imperial.oz} oz`;

  return (
    <View style={styles.wrap}>
      <View style={styles.toggle}>
        <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: highlightX }] }]} />
        <Pressable style={styles.toggleBtn} onPress={() => switchUnit("kg")}>
          <Text style={[styles.toggleText, unit === "kg" && styles.toggleTextOn]}>kg</Text>
        </Pressable>
        <Pressable style={styles.toggleBtn} onPress={() => switchUnit("lb")}>
          <Text style={[styles.toggleText, unit === "lb" && styles.toggleTextOn]}>lb</Text>
        </Pressable>
      </View>

      <Animated.View style={[styles.hero, { transform: [{ scale: pulse }] }]}>
        <Text style={styles.heroValue}>{hero}</Text>
        <Text style={styles.heroUnit}>{unit === "kg" ? "kg" : "lb · oz"}</Text>
      </Animated.View>

      {unit === "kg" ? (
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.colLabel}>kg</Text>
            <NumberWheel
              values={KG_VALUES}
              value={metric.kg}
              onChange={(kg) => bump(joinKg(kg, metric.g))}
              width={120}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.colLabel}>g</Text>
            <NumberWheel
              values={G_VALUES}
              value={metric.g}
              onChange={(g) => bump(joinKg(metric.kg, g))}
              width={100}
            />
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.colLabel}>lb</Text>
            <NumberWheel
              values={LB_VALUES}
              value={imperial.lb}
              onChange={(lb) => bump(joinLb(lb, imperial.oz))}
              width={120}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.colLabel}>oz</Text>
            <NumberWheel
              values={OZ_VALUES}
              value={imperial.oz}
              onChange={(oz) => bump(joinLb(imperial.lb, oz))}
              width={90}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  wrap: {
    gap: 14,
    alignItems: "center",
  },
  toggle: {
    width: 152,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.separator,
    flexDirection: "row",
    position: "relative",
    overflow: "hidden",
  },
  toggleThumb: {
    position: "absolute",
    top: 3,
    width: 72,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceRaised,
  },
  toggleBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  toggleText: {
    ...type.headline,
    fontSize: 15,
    color: colors.secondary,
  },
  toggleTextOn: {
    color: colors.label,
  },
  hero: {
    alignItems: "center",
    gap: 2,
    minHeight: 70,
    justifyContent: "center",
  },
  heroValue: {
    color: colors.label,
    fontSize: 48,
    fontWeight: "700",
    letterSpacing: -1,
    lineHeight: 54,
  },
  heroUnit: {
    ...type.footnote,
    color: colors.secondary,
  },
  row: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    justifyContent: "center",
    width: "100%",
  },
  col: {
    alignItems: "center",
    gap: 6,
  },
  colLabel: {
    ...type.footnote,
    color: colors.secondary,
    fontWeight: "600",
    letterSpacing: 0.8,
  },
}));
