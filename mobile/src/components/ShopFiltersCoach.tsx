import { useTheme } from "../theme/ThemeContext";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = {
  visible: boolean;
  topInset: number;
  onDismiss: () => void;
  onOpenFilters: () => void;
};

/** Tip corto al entrar a Compras. */
export function ShopFiltersCoach({ visible, topInset, onDismiss, onOpenFilters }: Props) {
  useTheme();
  if (!visible) return null;

  return (
    <View style={styles.overlay}>
      <Pressable style={styles.backdrop} onPress={onDismiss} accessibilityLabel="Cerrar tip" />

      <View style={[styles.stack, { paddingTop: topInset + 58 }]} pointerEvents="box-none">
        <View style={styles.card}>
          <View style={styles.arrowTop} />
          <Text style={styles.title}>Filtros</Text>
          <Text style={styles.body}>Presupuesto, orden y tallas para buscar o pedir a VANE.</Text>
          <Pressable
            onPress={onOpenFilters}
            style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}
          >
            <Text style={styles.linkText}>Abrir</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={onDismiss}
          style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
        >
          <Text style={styles.closeText}>Listo</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFill,
      zIndex: 40,
    },
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: "rgba(0,0,0,0.52)",
    },
    stack: {
      paddingHorizontal: 20,
      gap: 12,
      alignItems: "stretch",
    },
    card: {
      borderRadius: 16,
      borderCurve: "continuous",
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.separator,
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 8,
    },
    arrowTop: {
      position: "absolute",
      top: -7,
      right: 22,
      width: 14,
      height: 14,
      backgroundColor: colors.surface,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: colors.separator,
      transform: [{ rotate: "45deg" }],
    },
    title: {
      ...type.headline,
    },
    body: {
      ...type.callout,
      color: colors.secondary,
    },
    linkBtn: {
      alignSelf: "flex-start",
      paddingVertical: 4,
    },
    linkText: {
      ...type.headline,
      color: colors.link,
    },
    closeBtn: {
      alignSelf: "center",
      paddingVertical: 10,
      paddingHorizontal: 18,
      borderRadius: radius.control,
      backgroundColor: colors.surfaceRaised,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.separator,
    },
    closeText: {
      ...type.headline,
    },
    pressed: {
      opacity: 0.85,
    },
  }),
);
