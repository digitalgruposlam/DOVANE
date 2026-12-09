import { useTheme } from "../theme/ThemeContext";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getPlanDayOptions, PlanDayOption } from "../outfit/planDays";
import { colors, radius, type, liveStyles } from "../theme/ios";

type PlanOutfitModalProps = {
  visible: boolean;
  onSkip: () => void;
  onPlan: (day: PlanDayOption) => void;
  onClear?: () => void;
  title?: string;
  subtitle?: string;
  skipLabel?: string;
  primaryLabel?: string;
  clearLabel?: string;
  showSavedToast?: boolean;
  initialDate?: string | null;
};

export function PlanOutfitModal({
  visible,
  onSkip,
  onPlan,
  onClear,
  title = "¿Para qué día?",
  subtitle = "Elige cuándo usarlo.",
  skipLabel = "Ahora no",
  primaryLabel = "Planificar",
  clearLabel = "Quitar del plan",
  showSavedToast = false,
  initialDate = null,
}: PlanOutfitModalProps) {
  useTheme();
  const insets = useSafeAreaInsets();
  const options = useMemo(() => getPlanDayOptions(), [visible]);
  const [selected, setSelected] = useState<string | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastY = useRef(new Animated.Value(-10)).current;

  useEffect(() => {
    if (!visible) {
      setSelected(null);
      toastOpacity.setValue(0);
      toastY.setValue(-10);
      return;
    }

    const match = options.find((day) => day.date === initialDate || day.key === initialDate);
    setSelected(match?.key ?? null);

    if (!showSavedToast) return;
    toastOpacity.setValue(0);
    toastY.setValue(-10);
    Animated.parallel([
      Animated.timing(toastOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(toastY, { toValue: 0, friction: 8, tension: 120, useNativeDriver: true }),
    ]).start();
  }, [visible, initialDate, options, showSavedToast, toastOpacity, toastY]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onSkip}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onSkip} />

        {showSavedToast ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.toast,
              {
                top: insets.top + 10,
                opacity: toastOpacity,
                transform: [{ translateY: toastY }],
              },
            ]}
          >
            <Text style={styles.toastText}>Outfit guardado</Text>
          </Animated.View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          <View style={styles.days}>
            {options.map((day) => {
              const active = selected === day.key;
              return (
                <Pressable
                  key={day.key}
                  onPress={() => setSelected(day.key)}
                  style={[styles.dayChip, active && styles.dayChipOn]}
                >
                  <Text style={[styles.dayText, active && styles.dayTextOn]}>{day.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={onSkip}
              style={({ pressed }) => [styles.btn, styles.btnGhost, pressed && styles.pressed]}
            >
              <Text style={styles.btnGhostText}>{skipLabel}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const day = options.find((entry) => entry.key === selected);
                if (day) onPlan(day);
              }}
              disabled={!selected}
              style={({ pressed }) => [
                styles.btn,
                styles.btnPrimary,
                !selected && styles.btnDisabled,
                pressed && selected && styles.pressed,
              ]}
            >
              <Text style={styles.btnPrimaryText}>{primaryLabel}</Text>
            </Pressable>
          </View>

          {onClear ? (
            <Pressable onPress={onClear} style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}>
              <Text style={styles.clearText}>{clearLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 24,
    },
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: "rgba(0,0,0,0.62)",
    },
    toast: {
      position: "absolute",
      alignSelf: "center",
      zIndex: 2,
      maxWidth: 340,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderRadius: radius.pill,
      borderCurve: "continuous",
      backgroundColor: colors.surfaceRaised,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.separator,
    },
    toastText: {
      ...type.headline,
      fontSize: 14,
      textAlign: "center",
    },
    card: {
      width: "100%",
      maxWidth: 360,
      borderRadius: 22,
      borderCurve: "continuous",
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.separator,
      paddingHorizontal: 20,
      paddingTop: 22,
      paddingBottom: 18,
      gap: 12,
      zIndex: 1,
    },
    title: {
      ...type.title2,
      fontSize: 22,
      lineHeight: 28,
    },
    subtitle: {
      ...type.callout,
      color: colors.secondary,
    },
    days: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      paddingTop: 4,
      paddingBottom: 4,
    },
    dayChip: {
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surfaceRaised,
    },
    dayChipOn: {
      backgroundColor: colors.label,
      borderColor: colors.label,
    },
    dayText: {
      ...type.caption,
      color: colors.secondary,
      fontWeight: "600",
      fontSize: 13,
    },
    dayTextOn: {
      color: colors.bg,
    },
    actions: {
      flexDirection: "row",
      gap: 10,
      paddingTop: 6,
    },
    btn: {
      flex: 1,
      height: 48,
      borderRadius: radius.control,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
    },
    btnGhost: {
      borderWidth: 1,
      borderColor: colors.separator,
    },
    btnGhostText: {
      ...type.headline,
      fontSize: 15,
    },
    btnPrimary: {
      backgroundColor: colors.label,
    },
    btnPrimaryText: {
      ...type.headline,
      fontSize: 15,
      color: colors.bg,
    },
    btnDisabled: {
      opacity: 0.4,
    },
    clearBtn: {
      alignItems: "center",
      paddingVertical: 4,
    },
    clearText: {
      ...type.footnote,
      color: colors.danger,
      fontWeight: "600",
    },
    pressed: {
      opacity: 0.75,
    },
  }),
);
