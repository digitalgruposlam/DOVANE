import { useTheme } from "../theme/ThemeContext";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { GarmentPhoto } from "./GarmentPhoto";
import { WardrobeItem } from "../outfit/wardrobe";
import { colors, type, liveStyles } from "../theme/ios";

type OutfitLookboardProps = {
  items: WardrobeItem[];
  style?: ViewStyle;
};

/** Composición minimalista con fotos reales (sin siluetas animadas). */
export function OutfitLookboard({ items, style }: OutfitLookboardProps) {
  useTheme();
  if (items.length === 0) {
    return (
      <View style={[styles.empty, style]}>
        <Text style={styles.emptyText}>Todavía no hay prendas en este look.</Text>
      </View>
    );
  }

  const top = items.filter((item) => item.step === "arriba" || item.step === "extras");
  const bottom = items.filter((item) => item.step === "abajo");
  const shoes = items.filter((item) => item.step === "calzado");
  const ordered = [...top, ...bottom, ...shoes];

  return (
    <View style={[styles.board, style]}>
      {ordered.map((item) => (
        <View key={item.id} style={styles.row}>
          <View style={styles.photoWrap}>
            <GarmentPhoto uri={item.imageUri} style={styles.photo} />
          </View>
          <View style={styles.meta}>
            <Text style={styles.subtype}>{item.subtype}</Text>
            <Text style={styles.name}>{item.name}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  board: {
    gap: 14,
    paddingVertical: 8,
  },
  empty: {
    minHeight: 160,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  emptyText: {
    ...type.callout,
    textAlign: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  photoWrap: {
    width: 92,
    height: 112,
    borderRadius: 14,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  },
  photo: {
    width: "100%",
    height: "100%",
  },
  meta: {
    flex: 1,
    gap: 4,
  },
  subtype: {
    ...type.footnote,
    color: colors.secondary,
    letterSpacing: 0.6,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  name: {
    ...type.headline,
    fontSize: 18,
  },
}));
