import { useTheme } from "../theme/ThemeContext";
import { Image, StyleSheet, Text, View, ViewStyle } from "react-native";
import { colors, type, liveStyles } from "../theme/ios";

type ProfileAvatarProps = {
  uri?: string | null;
  name?: string;
  size?: number;
  style?: ViewStyle;
};

export function ProfileAvatar({ uri, name = "", size = 36, style }: ProfileAvatarProps) {
  useTheme();
  const initial = (name.trim().charAt(0) || "?").toUpperCase();

  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: size / 2 }, style]}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : (
        <Text style={[styles.initial, { fontSize: size * 0.38 }]}>{initial}</Text>
      )}
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  wrap: {
    overflow: "hidden",
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  initial: {
    ...type.headline,
    color: colors.label,
    fontWeight: "600",
  },
}));
