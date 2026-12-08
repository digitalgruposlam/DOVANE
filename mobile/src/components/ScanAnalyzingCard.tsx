import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { vaneGold } from "../theme/gold";
import { colors, getThemeMode, radius, type, liveStyles } from "../theme/ios";

type Props = {
  uri: string;
  caption?: string;
  analyzing?: boolean;
};

/** Misma animación de escaneo; la foto se muestra completa (sin recorte). */
export function ScanAnalyzingCard({
  uri,
  caption = "Analizando prenda…",
  analyzing = true,
}: Props) {
  useTheme();
  const [scanHeight, setScanHeight] = useState(0);
  const [aspectRatio, setAspectRatio] = useState(3 / 4);
  const scanAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let alive = true;
    Image.getSize(
      uri,
      (width, height) => {
        if (!alive || width <= 0 || height <= 0) return;
        // Limita extremos para que no se dispare en panorámicas.
        const ratio = Math.min(Math.max(width / height, 0.55), 1.35);
        setAspectRatio(ratio);
      },
      () => {
        if (alive) setAspectRatio(3 / 4);
      },
    );
    return () => {
      alive = false;
    };
  }, [uri]);

  useEffect(() => {
    if (!analyzing || scanHeight <= 0) {
      scanAnim.stopAnimation();
      scanAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [analyzing, scanAnim, scanHeight]);

  const scanTranslateY =
    scanHeight > 0
      ? scanAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, Math.max(scanHeight - 3, 0)],
        })
      : 0;

  function onScanLayout(e: LayoutChangeEvent) {
    setScanHeight(e.nativeEvent.layout.height);
  }

  return (
    <View style={styles.scanCard}>
      <View style={[styles.scanFrame, { aspectRatio }]} onLayout={onScanLayout}>
        <Image source={{ uri }} style={styles.scanPhoto} resizeMode="contain" />
        {analyzing ? (
          <>
            <View style={styles.scanDim} pointerEvents="none" />
            <View style={styles.scanCorners} pointerEvents="none">
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
            </View>
            <Animated.View
              pointerEvents="none"
              style={[styles.scanBeam, { transform: [{ translateY: scanTranslateY }] }]}
            />
          </>
        ) : null}
      </View>
      <Text style={styles.scanCaption}>{caption}</Text>
    </View>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    scanCard: {
      borderRadius: radius.group,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surface,
      overflow: "hidden",
    },
    scanFrame: {
      width: "100%",
      backgroundColor: colors.surfaceRaised,
      overflow: "hidden",
    },
    scanPhoto: {
      ...StyleSheet.absoluteFillObject,
    },
    scanDim: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.22)",
    },
    scanCorners: {
      ...StyleSheet.absoluteFillObject,
    },
    corner: {
      position: "absolute",
      width: 28,
      height: 28,
      borderColor: vaneGold(getThemeMode()).solid,
    },
    cornerTL: {
      top: 14,
      left: 14,
      borderTopWidth: 2,
      borderLeftWidth: 2,
    },
    cornerTR: {
      top: 14,
      right: 14,
      borderTopWidth: 2,
      borderRightWidth: 2,
    },
    cornerBL: {
      bottom: 14,
      left: 14,
      borderBottomWidth: 2,
      borderLeftWidth: 2,
    },
    cornerBR: {
      bottom: 14,
      right: 14,
      borderBottomWidth: 2,
      borderRightWidth: 2,
    },
    scanBeam: {
      position: "absolute",
      left: 0,
      right: 0,
      height: 3,
      backgroundColor: vaneGold(getThemeMode()).solid,
      shadowColor: vaneGold(getThemeMode()).solid,
      shadowOpacity: 0.9,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 0 },
    },
    scanCaption: {
      ...type.footnote,
      fontWeight: "600",
      letterSpacing: 0.4,
      color: vaneGold(getThemeMode()).solid,
      textAlign: "center",
      paddingVertical: 12,
    },
  }),
);
