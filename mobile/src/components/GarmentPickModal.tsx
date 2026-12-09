import { useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScanCandidate, useScanQueue } from "../outfit/scanQueue";
import { NormBox } from "../utils/cropImage";
import { useTheme } from "../theme/ThemeContext";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Frame = { w: number; h: number };
type Edge = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

const MIN = 0.08;
const HANDLE = 22;

/** Elige cuál prenda guardar y confirma el encuadre arrastrando los bordes. */
export function GarmentPickModal() {
  useTheme();
  const insets = useSafeAreaInsets();
  const { jobs, resolveChoice, skipChoice } = useScanQueue();
  const job = useMemo(
    () => jobs.find((entry) => entry.status === "needsChoice" && entry.candidates?.length) ?? null,
    [jobs],
  );
  const [selected, setSelected] = useState<ScanCandidate | null>(null);
  const [box, setBox] = useState<NormBox>({ x: 0.2, y: 0.2, w: 0.6, h: 0.6 });
  const [frame, setFrame] = useState<Frame>({ w: 1, h: 1 });
  const [busy, setBusy] = useState(false);

  const boxRef = useRef(box);
  const fittedRef = useRef({ left: 0, top: 0, width: 1, height: 1 });
  const startRef = useRef<NormBox>(box);
  const edgeRef = useRef<Edge>("move");

  useEffect(() => {
    boxRef.current = box;
  }, [box]);

  useEffect(() => {
    if (!job?.candidates?.length) {
      setSelected(null);
      return;
    }
    const first = job.candidates[0];
    setSelected(first);
    setBox(clampBox(first.box));
    setBusy(false);
  }, [job?.id, job?.candidates]);

  useEffect(() => {
    if (!selected) return;
    setBox(clampBox(selected.box));
  }, [selected?.id]);

  const fitted = fitContain(frame.w, frame.h, job?.width || frame.w, job?.height || frame.h);
  fittedRef.current = fitted;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        startRef.current = boxRef.current;
        const { locationX, locationY } = event.nativeEvent;
        edgeRef.current = hitEdge(locationX, locationY, boxRef.current, fittedRef.current);
      },
      onPanResponderMove: (_event, gesture) => {
        const fit = fittedRef.current;
        if (fit.width <= 0 || fit.height <= 0) return;
        const dx = gesture.dx / fit.width;
        const dy = gesture.dy / fit.height;
        setBox(resizeBox(startRef.current, edgeRef.current, dx, dy));
      },
    }),
  ).current;

  if (!job || !selected) return null;

  function onLayout(e: LayoutChangeEvent) {
    setFrame({
      w: e.nativeEvent.layout.width,
      h: e.nativeEvent.layout.height,
    });
  }

  const left = fitted.left + box.x * fitted.width;
  const top = fitted.top + box.y * fitted.height;
  const width = box.w * fitted.width;
  const height = box.h * fitted.height;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => undefined}>
      <View style={[styles.root, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.card}>
          <Text style={styles.title}>Elige la prenda</Text>
          <Text style={styles.body}>Arrastra el marco para encuadrar.</Text>

          <View style={styles.preview} onLayout={onLayout}>
            <Image source={{ uri: job.localUri }} style={styles.photo} resizeMode="contain" />
            <View
              style={[styles.crop, { left, top, width, height }]}
              {...pan.panHandlers}
            >
              <View style={[styles.handle, styles.handleNW]} />
              <View style={[styles.handle, styles.handleNE]} />
              <View style={[styles.handle, styles.handleSW]} />
              <View style={[styles.handle, styles.handleSE]} />
              <View style={[styles.handleBar, styles.handleN]} />
              <View style={[styles.handleBar, styles.handleS]} />
              <View style={[styles.handleBarV, styles.handleW]} />
              <View style={[styles.handleBarV, styles.handleE]} />
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {(job.candidates ?? []).map((candidate) => {
              const on = selected.id === candidate.id;
              return (
                <Pressable
                  key={candidate.id}
                  onPress={() => setSelected(candidate)}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1}>
                    {candidate.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void resolveChoice(job.id, selected, clampBox(box)).finally(() => setBusy(false));
            }}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
          >
            <Text style={styles.primaryText}>{busy ? "Encuadrando…" : "Usar esta prenda"}</Text>
          </Pressable>

          <Pressable disabled={busy} onPress={() => skipChoice(job.id)} style={styles.skip}>
            <Text style={styles.skipText}>Saltar esta foto</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function clampBox(box: NormBox): NormBox {
  const x = Math.min(1 - MIN, Math.max(0, box.x));
  const y = Math.min(1 - MIN, Math.max(0, box.y));
  const w = Math.min(1 - x, Math.max(MIN, box.w));
  const h = Math.min(1 - y, Math.max(MIN, box.h));
  return { x, y, w, h };
}

function resizeBox(start: NormBox, edge: Edge, dx: number, dy: number): NormBox {
  let { x, y, w, h } = start;
  const right = x + w;
  const bottom = y + h;

  if (edge === "move") {
    x = Math.min(1 - w, Math.max(0, x + dx));
    y = Math.min(1 - h, Math.max(0, y + dy));
    return { x, y, w, h };
  }

  let nextX = x;
  let nextY = y;
  let nextRight = right;
  let nextBottom = bottom;

  if (edge.includes("w")) nextX = x + dx;
  if (edge.includes("e")) nextRight = right + dx;
  if (edge.includes("n")) nextY = y + dy;
  if (edge.includes("s")) nextBottom = bottom + dy;

  nextX = Math.max(0, Math.min(nextX, nextRight - MIN));
  nextY = Math.max(0, Math.min(nextY, nextBottom - MIN));
  nextRight = Math.min(1, Math.max(nextRight, nextX + MIN));
  nextBottom = Math.min(1, Math.max(nextBottom, nextY + MIN));

  return {
    x: nextX,
    y: nextY,
    w: nextRight - nextX,
    h: nextBottom - nextY,
  };
}

function hitEdge(
  locationX: number,
  locationY: number,
  box: NormBox,
  fitted: { left: number; top: number; width: number; height: number },
): Edge {
  // locationX/Y vienen relativos al View del marco.
  const width = Math.max(1, box.w * fitted.width);
  const height = Math.max(1, box.h * fitted.height);
  const nearL = locationX <= HANDLE;
  const nearR = locationX >= width - HANDLE;
  const nearT = locationY <= HANDLE;
  const nearB = locationY >= height - HANDLE;
  if (nearT && nearL) return "nw";
  if (nearT && nearR) return "ne";
  if (nearB && nearL) return "sw";
  if (nearB && nearR) return "se";
  if (nearT) return "n";
  if (nearB) return "s";
  if (nearL) return "w";
  if (nearR) return "e";
  return "move";
}

function fitContain(viewW: number, viewH: number, imgW: number, imgH: number) {
  if (viewW <= 0 || viewH <= 0 || imgW <= 0 || imgH <= 0) {
    return { left: 0, top: 0, width: viewW, height: viewH };
  }
  const scale = Math.min(viewW / imgW, viewH / imgH);
  const width = imgW * scale;
  const height = imgH * scale;
  return {
    left: (viewW - width) / 2,
    top: (viewH - height) / 2,
    width,
    height,
  };
}

const styles = liveStyles(() =>
  StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.55)",
      paddingHorizontal: 14,
    },
    card: {
      borderRadius: 20,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.separator,
      padding: 16,
      gap: 10,
      maxHeight: "92%",
    },
    title: {
      ...type.title2,
      fontSize: 20,
    },
    body: {
      ...type.footnote,
      color: colors.secondary,
      marginTop: -4,
    },
    preview: {
      width: "100%",
      aspectRatio: 0.85,
      borderRadius: radius.group,
      overflow: "hidden",
      backgroundColor: colors.surfaceRaised,
    },
    photo: {
      ...StyleSheet.absoluteFill,
    },
    crop: {
      position: "absolute",
      borderWidth: 2,
      borderColor: colors.label,
      borderRadius: 8,
      backgroundColor: "rgba(255,255,255,0.08)",
    },
    handle: {
      position: "absolute",
      width: 14,
      height: 14,
      borderRadius: 3,
      backgroundColor: colors.label,
      borderWidth: 1,
      borderColor: colors.bg,
    },
    handleNW: { left: 0, top: 0 },
    handleNE: { right: 0, top: 0 },
    handleSW: { left: 0, bottom: 0 },
    handleSE: { right: 0, bottom: 0 },
    handleBar: {
      position: "absolute",
      width: 28,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.label,
    },
    handleBarV: {
      position: "absolute",
      width: 4,
      height: 28,
      borderRadius: 2,
      backgroundColor: colors.label,
    },
    handleN: { top: 0, left: "50%", marginLeft: -14 },
    handleS: { bottom: 0, left: "50%", marginLeft: -14 },
    handleW: { left: 0, top: "50%", marginTop: -14 },
    handleE: { right: 0, top: "50%", marginTop: -14 },
    chips: {
      gap: 8,
      paddingVertical: 2,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surfaceRaised,
      maxWidth: 180,
    },
    chipOn: {
      backgroundColor: colors.label,
      borderColor: colors.label,
    },
    chipText: {
      ...type.footnote,
      color: colors.secondary,
      fontWeight: "600",
    },
    chipTextOn: {
      color: colors.bg,
    },
    primary: {
      height: 52,
      borderRadius: radius.control,
      backgroundColor: colors.label,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryText: {
      ...type.headline,
      color: colors.bg,
    },
    skip: {
      alignItems: "center",
      paddingVertical: 6,
    },
    skipText: {
      ...type.headline,
      color: colors.link,
    },
    pressed: {
      opacity: 0.85,
    },
  }),
);
