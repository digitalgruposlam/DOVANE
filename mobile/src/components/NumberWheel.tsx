import { useTheme } from "../theme/ThemeContext";
import { memo, useEffect, useRef } from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { colors, liveStyles } from "../theme/ios";

const ITEM_H = 52;
const VISIBLE = 5;
const PAD = ((VISIBLE - 1) / 2) * ITEM_H;

type NumberWheelProps = {
  values: number[];
  value: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  width?: number;
};

function nearestIndex(values: number[], value: number) {
  let best = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < values.length; i += 1) {
    const dist = Math.abs(values[i] - value);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

function indexFromOffset(y: number, length: number) {
  const raw = Math.round(y / ITEM_H);
  return Math.min(length - 1, Math.max(0, raw));
}

export function NumberWheel({
  values,
  value,
  onChange,
  format = String,
  width = 110,
}: NumberWheelProps) {
  useTheme();
  const scroller = useRef<ScrollView>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const startIndex = nearestIndex(values, value);
  const lastEmitted = useRef(values[startIndex] ?? value);
  const ignore = useRef(false);
  const placed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function emit(next: number) {
    if (Math.abs(next - lastEmitted.current) < 0.001) return;
    lastEmitted.current = next;
    onChangeRef.current(next);
  }

  function settle(y: number) {
    const nextIndex = indexFromOffset(y, values.length);
    const target = nextIndex * ITEM_H;
    const next = values[nextIndex];
    if (Math.abs(y - target) > 1) {
      ignore.current = true;
      scroller.current?.scrollTo({ y: target, animated: false });
      setTimeout(() => {
        ignore.current = false;
      }, 40);
    }
    if (next != null) emit(next);
  }

  useEffect(() => {
    const nextIndex = nearestIndex(values, value);
    const aligned = values[nextIndex];
    if (aligned == null || Math.abs(aligned - lastEmitted.current) < 0.001) return;
    lastEmitted.current = aligned;
    ignore.current = true;
    scroller.current?.scrollTo({ y: nextIndex * ITEM_H, animated: false });
    const unlock = setTimeout(() => {
      ignore.current = false;
    }, 60);
    return () => clearTimeout(unlock);
  }, [value, values]);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function schedule(y: number) {
    if (ignore.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => settle(y), 90);
  }

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    schedule(e.nativeEvent.contentOffset.y);
  }

  return (
    <View style={[styles.wheel, { width }]}>
      <View pointerEvents="none" style={styles.selection} />
      <ScrollView
        ref={scroller}
        style={styles.scroller}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        snapToAlignment="start"
        disableIntervalMomentum
        decelerationRate="fast"
        bounces={false}
        overScrollMode="never"
        nestedScrollEnabled
        scrollEventThrottle={32}
        contentOffset={{ x: 0, y: startIndex * ITEM_H }}
        contentContainerStyle={styles.content}
        onLayout={() => {
          if (placed.current) return;
          placed.current = true;
          const nextIndex = nearestIndex(values, lastEmitted.current);
          ignore.current = true;
          scroller.current?.scrollTo({ y: nextIndex * ITEM_H, animated: false });
          setTimeout(() => {
            ignore.current = false;
          }, 80);
        }}
        onScrollBeginDrag={() => {
          ignore.current = false;
          if (timer.current) clearTimeout(timer.current);
        }}
        onScroll={onScroll}
        onScrollEndDrag={(e) => schedule(e.nativeEvent.contentOffset.y)}
        onMomentumScrollEnd={(e) => {
          if (timer.current) clearTimeout(timer.current);
          if (ignore.current) return;
          settle(e.nativeEvent.contentOffset.y);
        }}
      >
        <View style={styles.pad} />
        {values.map((item) => (
          <WheelItem key={item} label={format(item)} />
        ))}
        <View style={styles.pad} />
      </ScrollView>
    </View>
  );
}

const WheelItem = memo(function WheelItem({ label }: { label: string }) {
  return (
    <View style={styles.item}>
      <Text style={styles.itemText}>{label}</Text>
    </View>
  );
});

const styles = liveStyles(() =>
  StyleSheet.create({
    wheel: {
      height: ITEM_H * VISIBLE,
      overflow: "hidden",
    },
    scroller: {
      height: ITEM_H * VISIBLE,
    },
    content: {
      alignItems: "center",
    },
    pad: {
      height: PAD,
    },
    selection: {
      position: "absolute",
      left: 4,
      right: 4,
      top: PAD,
      height: ITEM_H,
      borderRadius: 14,
      borderCurve: "continuous",
      backgroundColor: "rgba(255,255,255,0.08)",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: "rgba(255,255,255,0.14)",
      zIndex: 1,
    },
    item: {
      height: ITEM_H,
      width: "100%",
      alignItems: "center",
      justifyContent: "center",
    },
    itemText: {
      color: colors.label,
      fontSize: 30,
      fontWeight: "700",
      letterSpacing: -0.5,
    },
  }),
);
