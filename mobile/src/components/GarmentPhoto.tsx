import { useState } from "react";
import { Image, ImageStyle, StyleProp, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { colors, liveStyles, type } from "../theme/ios";

type Props = {
  uri?: string | null;
  style?: StyleProp<ImageStyle>;
  resizeMode?: "cover" | "contain" | "stretch" | "center";
};

function canShow(uri?: string | null) {
  if (!uri) return false;
  return uri.startsWith("https://") || uri.startsWith("http://") || uri.startsWith("data:");
}

/** Las fotos blob:/file: del navegador mueren al recargar. Esas se muestran como pendientes de volver a subir. */
export function GarmentPhoto({ uri, style, resizeMode = "cover" }: Props) {
  useTheme();
  const [broken, setBroken] = useState(false);
  if (!canShow(uri) || broken) {
    return (
      <View style={[styles.fallback, style]}>
        <Text style={styles.label}>Vuelve a subir la foto</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri: uri! }}
      style={style}
      resizeMode={resizeMode}
      onError={() => setBroken(true)}
    />
  );
}

const styles = liveStyles(() => StyleSheet.create({
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
    padding: 8,
  },
  label: {
    ...type.caption,
    textAlign: "center",
  },
}));
