import { useTheme } from "../theme/ThemeContext";
import { useMemo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, type, liveStyles } from "../theme/ios";
import { NumberWheel } from "./NumberWheel";

export type HeightUnit = "cm" | "ft";

const CM_VALUES = Array.from({ length: 111 }, (_, i) => 120 + i); // 120..230
const MM_VALUES = Array.from({ length: 10 }, (_, i) => i); // 0..9 mm (= 0.0..0.9 cm)
const FT_VALUES = [3, 4, 5, 6, 7];
const IN_VALUES = Array.from({ length: 120 }, (_, i) => Math.round(i * 0.1 * 10) / 10); // 0.0..11.9

type HeightPickerProps = {
  valueCm: number;
  onChange: (cm: number) => void;
};

function clampCm(cm: number) {
  return Math.min(230, Math.max(120, Math.round(cm * 10) / 10));
}

function splitCm(cm: number) {
  const safe = clampCm(cm);
  const whole = Math.floor(safe);
  const mm = Math.round((safe - whole) * 10);
  return { cm: whole, mm: Math.min(9, Math.max(0, mm)) };
}

function joinCm(cm: number, mm: number) {
  return clampCm(cm + mm / 10);
}

function splitFt(cm: number) {
  const totalIn = cm / 2.54;
  let feet = Math.floor(totalIn / 12);
  let inches = Math.round((totalIn - feet * 12) * 10) / 10;
  if (inches >= 12) {
    feet += 1;
    inches = 0;
  }
  feet = Math.min(7, Math.max(3, feet));
  return { feet, inches };
}

function joinFt(feet: number, inches: number) {
  return clampCm((feet * 12 + inches) * 2.54);
}

export function HeightPicker({ valueCm, onChange }: HeightPickerProps) {
  useTheme();
  const [unit, setUnit] = useState<HeightUnit>("cm");
  const unitAnim = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  const metric = useMemo(() => splitCm(valueCm), [valueCm]);
  const imperial = useMemo(() => splitFt(valueCm), [valueCm]);

  function switchUnit(next: HeightUnit) {
    if (next === unit) return;
    setUnit(next);
    Animated.parallel([
      Animated.spring(unitAnim, {
        toValue: next === "cm" ? 0 : 1,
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

  function bump(nextCm: number) {
    onChange(nextCm);
  }

  const highlightX = unitAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [4, 76],
  });

  const hero =
    unit === "cm"
      ? `${metric.cm}.${metric.mm}`
      : `${imperial.feet}' ${imperial.inches.toFixed(1)}"`;

  return (
    <View style={styles.wrap}>
      <View style={styles.toggle}>
        <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: highlightX }] }]} />
        <Pressable style={styles.toggleBtn} onPress={() => switchUnit("cm")}>
          <Text style={[styles.toggleText, unit === "cm" && styles.toggleTextOn]}>cm</Text>
        </Pressable>
        <Pressable style={styles.toggleBtn} onPress={() => switchUnit("ft")}>
          <Text style={[styles.toggleText, unit === "ft" && styles.toggleTextOn]}>ft</Text>
        </Pressable>
      </View>

      <Animated.View style={[styles.hero, { transform: [{ scale: pulse }] }]}>
        <Text style={styles.heroValue}>{hero}</Text>
        <Text style={styles.heroUnit}>{unit === "cm" ? "cm" : "ft · in"}</Text>
      </Animated.View>

      {unit === "cm" ? (
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.colLabel}>cm</Text>
            <NumberWheel
              values={CM_VALUES}
              value={metric.cm}
              onChange={(cm) => bump(joinCm(cm, metric.mm))}
              width={120}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.colLabel}>mm</Text>
            <NumberWheel
              values={MM_VALUES}
              value={metric.mm}
              onChange={(mm) => bump(joinCm(metric.cm, mm))}
              width={90}
            />
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.colLabel}>ft</Text>
            <NumberWheel
              values={FT_VALUES}
              value={imperial.feet}
              onChange={(feet) => bump(joinFt(feet, imperial.inches))}
              width={90}
              format={(v) => `${v}'`}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.colLabel}>in</Text>
            <NumberWheel
              values={IN_VALUES}
              value={imperial.inches}
              onChange={(inches) => bump(joinFt(imperial.feet, inches))}
              width={120}
              format={(v) => v.toFixed(1)}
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
