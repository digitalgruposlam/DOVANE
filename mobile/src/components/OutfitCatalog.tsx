import { useTheme } from "../theme/ThemeContext";
import { Image, StyleSheet, Text, View, ViewStyle } from "react-native";
import { GarmentCategory, OutfitPiece } from "../outfit/types";
import { colors, type, liveStyles } from "../theme/ios";
import { GarmentSilhouette } from "./GarmentSilhouette";

type OutfitCatalogProps = {
  pieces: OutfitPiece[];
  style?: ViewStyle;
  showLabels?: boolean;
};

type Slot = {
  category: GarmentCategory;
  top: `${number}%`;
  left: `${number}%`;
  width: number;
  height: number;
  rotate?: string;
  zIndex: number;
};

/** Posiciones tipo catálogo / flat-lay de moda. */
const SLOTS: Slot[] = [
  { category: "chaqueta", top: "4%", left: "48%", width: 132, height: 142, rotate: "8deg", zIndex: 2 },
  { category: "camiseta", top: "10%", left: "14%", width: 118, height: 136, rotate: "-6deg", zIndex: 3 },
  { category: "pantalon", top: "42%", left: "28%", width: 108, height: 148, rotate: "3deg", zIndex: 2 },
  { category: "calzado", top: "72%", left: "8%", width: 118, height: 68, rotate: "-12deg", zIndex: 4 },
  { category: "accesorios", top: "68%", left: "62%", width: 72, height: 72, rotate: "10deg", zIndex: 5 },
];

export function OutfitCatalog({ pieces, style, showLabels = true }: OutfitCatalogProps) {
  useTheme();
  const byCategory = new Map(pieces.map((p) => [p.category, p]));

  return (
    <View style={[styles.canvas, style]}>
      {SLOTS.map((slot) => {
        const piece = byCategory.get(slot.category);
        if (!piece) return null;

        return (
          <View
            key={slot.category}
            style={[
              styles.slot,
              {
                top: slot.top,
                left: slot.left,
                width: slot.width,
                height: slot.height,
                zIndex: slot.zIndex,
                transform: slot.rotate ? [{ rotate: slot.rotate }] : undefined,
              },
            ]}
          >
            {piece.imageUri ? (
              <Image
                source={{ uri: piece.imageUri }}
                style={styles.photo}
                resizeMode="contain"
              />
            ) : (
              <GarmentSilhouette
                category={piece.category}
                color={piece.tone}
                width={slot.width}
                height={slot.height}
              />
            )}
            {showLabels ? (
              <View style={styles.labelChip}>
                <Text style={styles.labelText} numberOfLines={1}>
                  {piece.label}
                </Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  canvas: {
    width: "100%",
    aspectRatio: 0.86,
    borderRadius: 18,
    borderCurve: "continuous",
    backgroundColor: "#141414",
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  },
  slot: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  photo: {
    width: "100%",
    height: "100%",
  },
  labelChip: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: "rgba(0,0,0,0.55)",
    maxWidth: "100%",
  },
  labelText: {
    ...type.caption,
    color: colors.label,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
}));
