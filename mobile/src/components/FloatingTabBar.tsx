import { vaneGold } from "../theme/gold";
import { colors, liveStyles } from "../theme/ios";
import { useTheme } from "../theme/ThemeContext";
import { ComponentType, useEffect, useRef, useState } from "react";
import { BlurView } from "expo-blur";
import {
  Animated,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClosetIcon, HomeIcon, OutfitsIcon, ShopIcon } from "./TabIcons";

export type AppTab = "home" | "closet" | "outfits" | "shop";

const TABS: {
  key: AppTab;
  Icon: ComponentType<{ size?: number; color?: string }>;
}[] = [
  { key: "home", Icon: HomeIcon },
  { key: "closet", Icon: ClosetIcon },
  { key: "outfits", Icon: OutfitsIcon },
  { key: "shop", Icon: ShopIcon },
];

const ITEM_W = 56;
const ITEM_H = 44;
const ROW_PAD_X = 10;

type FloatingTabBarProps = {
  active: AppTab;
  onChange?: (tab: AppTab) => void;
  /** Acento activo (p. ej. dorado en VANE). */
  accent?: string;
};

export function FloatingTabBar({ active, onChange, accent }: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const { mode } = useTheme();
  const resolvedAccent = accent ?? colors.label;
  const activeIndex = Math.max(0, TABS.findIndex((t) => t.key === active));
  const [rowWidth, setRowWidth] = useState(0);
  const slide = useRef(new Animated.Value(activeIndex)).current;
  const scales = useRef(TABS.map((_, i) => new Animated.Value(i === activeIndex ? 1 : 0.92))).current;

  useEffect(() => {
    Animated.spring(slide, {
      toValue: activeIndex,
      useNativeDriver: true,
      friction: 7,
      tension: 120,
      overshootClamping: false,
    }).start();

    scales.forEach((scale, i) => {
      Animated.spring(scale, {
        toValue: i === activeIndex ? 1 : 0.92,
        useNativeDriver: true,
        friction: 6,
        tension: 140,
      }).start();
    });
  }, [activeIndex, scales, slide]);

  const onRowLayout = (e: LayoutChangeEvent) => {
    setRowWidth(e.nativeEvent.layout.width);
  };

  const slotWidth = rowWidth > 0 ? (rowWidth - ROW_PAD_X * 2) / TABS.length : 0;
  const indicatorX =
    rowWidth > 0
      ? slide.interpolate({
          inputRange: TABS.map((_, i) => i),
          outputRange: TABS.map((_, i) => ROW_PAD_X + i * slotWidth + (slotWidth - ITEM_W) / 2),
        })
      : 0;

  const gold = vaneGold(mode);
  const isGold = Boolean(accent);
  const indicatorBg = isGold
    ? gold.glow
    : mode === "dark"
      ? "rgba(255,255,255,0.18)"
      : "rgba(0,0,0,0.1)";
  const idle = isGold
    ? gold.idle
    : mode === "dark"
      ? "rgba(255,255,255,0.55)"
      : "rgba(0,0,0,0.45)";

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 14) }]} pointerEvents="box-none">
      <View style={styles.pill}>
        {Platform.OS !== "web" ? (
          <BlurView
            intensity={55}
            tint={mode === "dark" ? "dark" : "light"}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View style={styles.row} onLayout={onRowLayout}>
          {rowWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.indicator,
                {
                  backgroundColor: indicatorBg,
                  transform: [{ translateX: indicatorX as Animated.AnimatedInterpolation<number> }],
                },
              ]}
            />
          ) : null}

          {TABS.map(({ key, Icon }, index) => {
            const selected = active === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                onPress={() => onChange?.(key)}
                style={styles.item}
              >
                <Animated.View style={{ transform: [{ scale: scales[index] }] }}>
                  <Icon size={22} color={selected ? resolvedAccent : idle} />
                </Animated.View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    paddingHorizontal: 20,
  },
  pill: {
    width: "100%",
    maxWidth: 360,
    height: 64,
    borderRadius: 32,
    borderCurve: "continuous",
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    backgroundColor: colors.glass,
    justifyContent: "center",
    ...(Platform.OS === "web"
      ? ({
          backdropFilter: "blur(28px)",
          WebkitBackdropFilter: "blur(28px)",
        } as object)
      : null),
  },
  row: {
    height: ITEM_H,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: ROW_PAD_X,
  },
  indicator: {
    position: "absolute",
    left: 0,
    top: 0,
    width: ITEM_W,
    height: ITEM_H,
    borderRadius: 22,
    borderCurve: "continuous",
  },
  item: {
    flex: 1,
    height: ITEM_H,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
}));
