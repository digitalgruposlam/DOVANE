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

const ORDER: GarmentCategory[] = ["camiseta", "chaqueta", "pantalon", "calzado", "accesorios"];

function orderedPieces(pieces: OutfitPiece[]) {
  const rank = (category: GarmentCategory) => {
    const index = ORDER.indexOf(category);
    return index === -1 ? ORDER.length : index;
  };
  return [...pieces].sort((a, b) => rank(a.category) - rank(b.category) || a.label.localeCompare(b.label));
}

export function OutfitCatalog({ pieces, style, showLabels = true }: OutfitCatalogProps) {
  useTheme();
  const list = orderedPieces(pieces);

  return (
    <View style={[styles.grid, style]}>
      {list.map((piece) => (
        <View key={piece.id} style={styles.cell}>
          <View style={styles.frame}>
            {piece.imageUri ? (
              <Image source={{ uri: piece.imageUri }} style={styles.photo} resizeMode="contain" />
            ) : (
              <GarmentSilhouette category={piece.category} color={piece.tone} width={88} height={88} />
            )}
          </View>
          {showLabels ? (
            <Text style={styles.label} numberOfLines={2}>
              {piece.label}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  grid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  cell: {
    width: "48%",
    gap: 8,
  },
  frame: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 14,
    borderCurve: "continuous",
    backgroundColor: colors.surfaceRaised,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    padding: 8,
  },
  photo: {
    width: "100%",
    height: "100%",
  },
  label: {
    ...type.caption,
    color: colors.label,
    fontWeight: "600",
    textAlign: "center",
  },
}));
