import { useTheme } from "../theme/ThemeContext";
import { memo, useEffect, useRef } from "react";
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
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
  const listRef = useRef<FlatList<number>>(null);
  const lastEmitted = useRef(value);
  const dragging = useRef(false);
  const index = nearestIndex(values, value);

  function commitOffset(y: number) {
    const nextIndex = indexFromOffset(y, values.length);
    const next = values[nextIndex];
    listRef.current?.scrollToOffset({ offset: nextIndex * ITEM_H, animated: true });
    if (Math.abs(next - lastEmitted.current) < 0.001) return;
    lastEmitted.current = next;
    onChange(next);
  }

  useEffect(() => {
    const nextIndex = nearestIndex(values, value);
    lastEmitted.current = values[nextIndex];
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({ offset: nextIndex * ITEM_H, animated: false });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values]);

  useEffect(() => {
    if (dragging.current) return;
    if (Math.abs(lastEmitted.current - value) < 0.001) return;
    const nextIndex = nearestIndex(values, value);
    lastEmitted.current = values[nextIndex];
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({ offset: nextIndex * ITEM_H, animated: true });
    });
  }, [value, values]);

  function handleEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    dragging.current = false;
    commitOffset(e.nativeEvent.contentOffset.y);
  }

  return (
    <View style={[styles.wheel, { width }]}>
      <View pointerEvents="none" style={styles.selection} />
      <FlatList
        ref={listRef}
        data={values}
        keyExtractor={(item) => String(item)}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        snapToAlignment="start"
        disableIntervalMomentum
        decelerationRate={Platform.OS === "ios" ? "fast" : 0.98}
        bounces={false}
        overScrollMode="never"
        nestedScrollEnabled
        removeClippedSubviews
        windowSize={7}
        maxToRenderPerBatch={8}
        initialNumToRender={VISIBLE + 2}
        updateCellsBatchingPeriod={50}
        getItemLayout={(_, i) => ({ length: ITEM_H, offset: ITEM_H * i, index: i })}
        contentContainerStyle={{ paddingVertical: PAD }}
        initialScrollIndex={index}
        onScrollToIndexFailed={({ index: failed }) => {
          requestAnimationFrame(() => {
            listRef.current?.scrollToOffset({ offset: failed * ITEM_H, animated: false });
          });
        }}
        onScrollBeginDrag={() => {
          dragging.current = true;
        }}
        onMomentumScrollEnd={handleEnd}
        onScrollEndDrag={(e) => {
          // Si no hay momentum, igual fijamos valor.
          if (e.nativeEvent.velocity && Math.abs(e.nativeEvent.velocity.y) > 0.05) {
            dragging.current = true;
            return;
          }
          handleEnd(e);
        }}
        renderItem={({ item }) => <WheelItem label={format(item)} />}
      />
    </View>
  );
}

const WheelItem = memo(function WheelItem({ label }: { label: string }) {
  useTheme();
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
