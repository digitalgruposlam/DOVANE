import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useScanQueue } from "../outfit/scanQueue";
import { RootStackParamList } from "../navigation/types";
import { useTheme } from "../theme/ThemeContext";
import { vaneGold } from "../theme/gold";
import { colors, type } from "../theme/ios";

const REVIEW_COLOR = "#E8913A";
const ERROR_COLOR = "#FF453A";

/** Círculo/píldora junto al menú: proceso, revisión u error. Abre Nueva prenda. */
export function ScanProgressBadge({ floating = false }: { floating?: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { mode } = useTheme();
  const { pending, attention, pulse } = useScanQueue();
  const [showCheck, setShowCheck] = useState(false);
  const spin = useRef(new Animated.Value(0)).current;
  const lastPulse = useRef(pulse);
  const gold = vaneGold(mode);

  const modeKind =
    pending > 0 ? "processing" : showCheck ? "check" : attention === "review" ? "review" : attention === "error" ? "error" : null;
  const visible = modeKind != null;

  useEffect(() => {
    if (pulse <= lastPulse.current) {
      lastPulse.current = pulse;
      return;
    }
    lastPulse.current = pulse;
    if (attention) return;
    setShowCheck(true);
    const timer = setTimeout(() => setShowCheck(false), 900);
    return () => clearTimeout(timer);
  }, [pulse, attention]);

  useEffect(() => {
    if (modeKind !== "processing") {
      spin.stopAnimation();
      spin.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [modeKind, spin]);

  if (!visible) return null;

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const label =
    modeKind === "check"
      ? "Prenda lista"
      : modeKind === "processing"
        ? `Faltan ${pending} por procesar`
        : modeKind === "review"
          ? "Revisión"
          : "Error";

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      hitSlop={8}
      onPress={() => navigation.navigate("AddGarment")}
      style={({ pressed }) => [
        styles.badge,
        floating && styles.floating,
        modeKind === "check" && { backgroundColor: gold.solid },
        modeKind === "review" && styles.badgeReview,
        modeKind === "error" && styles.badgeError,
        (modeKind === "review" || modeKind === "error") && styles.badgeWide,
        pressed && styles.pressed,
      ]}
    >
      {modeKind === "processing" ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.ring,
              {
                borderTopColor: gold.solid,
                borderRightColor: gold.solid,
                transform: [{ rotate }],
              },
            ]}
          />
          <Text style={styles.mark}>{String(pending)}</Text>
        </>
      ) : modeKind === "check" ? (
        <Text style={[styles.mark, styles.markOnCheck]}>✓</Text>
      ) : modeKind === "review" ? (
        <View style={styles.row}>
          <Text style={[styles.symbol, { color: REVIEW_COLOR }]}>!</Text>
          <Text style={[styles.caption, { color: REVIEW_COLOR }]}>Revisión</Text>
        </View>
      ) : (
        <View style={styles.row}>
          <Text style={[styles.symbol, { color: ERROR_COLOR }]}>✕</Text>
          <Text style={[styles.caption, { color: ERROR_COLOR }]}>Error</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.separator,
    paddingHorizontal: 6,
  },
  badgeWide: {
    paddingHorizontal: 10,
  },
  badgeReview: {
    borderColor: REVIEW_COLOR,
    backgroundColor: "rgba(232,145,58,0.14)",
  },
  badgeError: {
    borderColor: ERROR_COLOR,
    backgroundColor: "rgba(255,69,58,0.14)",
  },
  floating: {
    marginLeft: 2,
  },
  pressed: {
    opacity: 0.82,
  },
  ring: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "transparent",
  },
  mark: {
    ...type.caption,
    color: colors.label,
    fontWeight: "700",
    fontSize: 12,
  },
  markOnCheck: {
    color: "#1A1408",
    fontSize: 14,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  symbol: {
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 16,
  },
  caption: {
    ...type.caption,
    fontWeight: "700",
    fontSize: 11,
  },
});
