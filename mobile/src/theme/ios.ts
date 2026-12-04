import { Platform, StyleSheet, TextStyle, ViewStyle, ImageStyle } from "react-native";

export type ThemeMode = "dark" | "light";

export type AppColors = {
  bg: string;
  surface: string;
  surfaceRaised: string;
  separator: string;
  label: string;
  secondary: string;
  tertiary: string;
  danger: string;
  success: string;
  link: string;
  /** Overlay / drawer glass. */
  glass: string;
  glassBorder: string;
  overlay: string;
};

export const darkColors: AppColors = {
  bg: "#000000",
  surface: "#1C1C1E",
  surfaceRaised: "#2C2C2E",
  separator: "#38383A",
  label: "#FFFFFF",
  secondary: "#8E8E93",
  tertiary: "#636366",
  danger: "#FF453A",
  success: "#30D158",
  link: "#0A84FF",
  glass: "rgba(10,10,12,0.82)",
  glassBorder: "rgba(255,255,255,0.14)",
  overlay: "rgba(0,0,0,0.55)",
};

export const lightColors: AppColors = {
  bg: "#FFFFFF",
  surface: "#F2F2F7",
  surfaceRaised: "#FFFFFF",
  separator: "#C6C6C8",
  label: "#000000",
  secondary: "#6C6C70",
  tertiary: "#8E8E93",
  danger: "#FF3B30",
  success: "#34C759",
  link: "#007AFF",
  glass: "rgba(245,245,247,0.9)",
  glassBorder: "rgba(0,0,0,0.1)",
  overlay: "rgba(0,0,0,0.4)",
};

/** Mutable palette — ThemeProvider updates these in place. */
export const colors: AppColors = { ...darkColors };

let themeVersion = 0;
let themeMode: ThemeMode = "dark";

export function getThemeVersion() {
  return themeVersion;
}

export function getThemeMode(): ThemeMode {
  return themeMode;
}

export function applyThemePalette(mode: ThemeMode) {
  themeMode = mode;
  const next = mode === "light" ? lightColors : darkColors;
  (Object.keys(next) as (keyof AppColors)[]).forEach((key) => {
    colors[key] = next[key];
  });
  themeVersion += 1;
}

export const radius = {
  control: 14,
  group: 12,
  pill: 25,
};

export const fontFamily = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  default: undefined,
});

function makeType() {
  return {
    largeTitle: {
      fontFamily,
      color: colors.label,
      fontSize: 34,
      fontWeight: "700",
      letterSpacing: 0.37,
    } satisfies TextStyle,
    title2: {
      fontFamily,
      color: colors.label,
      fontSize: 22,
      fontWeight: "700",
      letterSpacing: 0.35,
    } satisfies TextStyle,
    body: {
      fontFamily,
      color: colors.label,
      fontSize: 17,
      fontWeight: "400",
      letterSpacing: -0.41,
    } satisfies TextStyle,
    callout: {
      fontFamily,
      color: colors.secondary,
      fontSize: 16,
      fontWeight: "400",
      letterSpacing: -0.32,
      lineHeight: 21,
    } satisfies TextStyle,
    footnote: {
      fontFamily,
      color: colors.secondary,
      fontSize: 13,
      fontWeight: "400",
      letterSpacing: -0.08,
    } satisfies TextStyle,
    headline: {
      fontFamily,
      color: colors.label,
      fontSize: 17,
      fontWeight: "600",
      letterSpacing: -0.41,
    } satisfies TextStyle,
    caption: {
      fontFamily,
      color: colors.secondary,
      fontSize: 12,
      fontWeight: "400",
      letterSpacing: 0,
    } satisfies TextStyle,
  };
}

type NamedStyles = { [key: string]: ViewStyle | TextStyle | ImageStyle };

/**
 * Styles that refresh when the theme version changes.
 * Use instead of bare StyleSheet.create so light/dark updates everywhere.
 */
export function liveStyles<T extends NamedStyles>(factory: () => T): T {
  let cachedVersion = -1;
  let cached: T | null = null;
  return new Proxy({} as T, {
    get(_target, prop) {
      if (cachedVersion !== themeVersion || !cached) {
        cached = StyleSheet.create(factory()) as T;
        cachedVersion = themeVersion;
      }
      return cached[prop as keyof T];
    },
  });
}

const typeProxy = liveStyles(() => makeType() as unknown as NamedStyles);
/** Typography tokens that track the active theme. */
export const type = typeProxy as unknown as ReturnType<typeof makeType>;
