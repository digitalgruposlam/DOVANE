import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { colors, type, liveStyles } from "../theme/ios";

export const SHOP_PLACEHOLDER_EXAMPLES = [
  "Outfit para una cita",
  "Look oficina casual",
  "Conjunto para frío",
  "Chamarra negra de cuero",
  "Recomiéndame un outfit completo",
  "Outfit para boda",
  "Tenis blancos minimalistas",
  "Look fin de semana",
] as const;

type Props = {
  visible: boolean;
  examples?: readonly string[];
};

/** Placeholder rotativo con fade para el cuadro de búsqueda de Compras. */
export function AnimatedShopPlaceholder({
  visible,
  examples = SHOP_PLACEHOLDER_EXAMPLES,
}: Props) {
  useTheme();
  const [index, setIndex] = useState(0);
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible || examples.length < 2) return;

    const timer = setInterval(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        setIndex((current) => (current + 1) % examples.length);
        Animated.timing(opacity, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }).start();
      });
    }, 3200);

    return () => clearInterval(timer);
  }, [visible, examples, opacity]);

  if (!visible) return null;

  return (
    <View pointerEvents="none" style={styles.wrap}>
      <Animated.View style={{ opacity }}>
        <Text style={styles.text}>{examples[index]}</Text>
      </Animated.View>
    </View>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    wrap: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: "flex-start",
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    text: {
      ...type.callout,
      color: colors.tertiary,
    },
  }),
);
