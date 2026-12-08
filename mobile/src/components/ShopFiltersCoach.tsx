import { useTheme } from "../theme/ThemeContext";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = {
  visible: boolean;
  topInset: number;
  onDismiss: () => void;
  onOpenFilters: () => void;
};

/** Tips ligeros al entrar a Compras. Tocá la pantalla o “Cerrar” para salir. */
export function ShopFiltersCoach({ visible, topInset, onDismiss, onOpenFilters }: Props) {
  useTheme();
  if (!visible) return null;

  return (
    <View style={styles.overlay}>
      <Pressable style={styles.backdrop} onPress={onDismiss} accessibilityLabel="Cerrar tips" />

      <View style={[styles.stack, { paddingTop: topInset + 58 }]} pointerEvents="box-none">
        <View style={styles.card}>
          <View style={styles.arrowTop} />
          <Text style={styles.eyebrow}>Filtros</Text>
          <Text style={styles.title}>Presupuesto y preferencias</Text>
          <Text style={styles.body}>
            El ícono de arriba abre tu tope de precio, orden y tallas. Aplica a Buscar y a las
            recomendaciones de VANE.
          </Text>
          <Pressable
            onPress={onOpenFilters}
            style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}
          >
            <Text style={styles.linkText}>Abrir filtros</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.eyebrow}>Atajo</Text>
          <Text style={styles.title}>También con “Ajustar”</Text>
          <Text style={styles.body}>
            En la barra de presupuesto puedes tocar Ajustar y dejar listo cuánto quieres gastar
            antes de buscar o pedir ideas a VANE.
          </Text>
        </View>

        <Pressable
          onPress={onDismiss}
          style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
        >
          <Text style={styles.closeText}>Cerrar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 40,
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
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
      gap: 4,
    },
    arrowTop: {
      position: "absolute",
      top: -6,
      right: 54,
      width: 12,
      height: 12,
      backgroundColor: colors.surface,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: colors.separator,
      transform: [{ rotate: "45deg" }],
    },
    eyebrow: {
      ...type.caption,
      fontWeight: "600",
      letterSpacing: 0.6,
      color: colors.secondary,
      textTransform: "uppercase",
    },
    title: {
      ...type.headline,
      color: colors.label,
      marginTop: 2,
    },
    body: {
      ...type.footnote,
      color: colors.secondary,
      lineHeight: 18,
      marginTop: 2,
    },
    linkBtn: {
      alignSelf: "flex-start",
      marginTop: 8,
      paddingVertical: 4,
    },
    linkText: {
      ...type.footnote,
      fontWeight: "700",
      color: colors.label,
      textDecorationLine: "underline",
    },
    closeBtn: {
      alignSelf: "center",
      marginTop: 8,
      minWidth: 140,
      height: 44,
      borderRadius: radius.control,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surfaceRaised,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 20,
    },
    closeText: {
      ...type.headline,
      color: colors.label,
    },
    pressed: { opacity: 0.8 },
  }),
);
