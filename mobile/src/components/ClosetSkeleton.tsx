import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { colors, radius } from "../theme/ios";

function Bone({ style }: { style?: object }) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.4,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return <Animated.View style={[styles.bone, style, { opacity }]} />;
}

/** Grid de tarjetas (armario, ropa sucia, builder). */
export function ClosetSkeleton({ count = 4 }: { count?: number }) {
  useTheme();
  return (
    <View style={styles.grid}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.card}>
          <Bone style={styles.photo} />
          <View style={styles.meta}>
            <Bone style={styles.lineWide} />
            <Bone style={styles.lineNarrow} />
            <Bone style={styles.button} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Filas tipo lista (outfits, planificador, vistos). */
export function ListSkeleton({ count = 3 }: { count?: number }) {
  useTheme();
  return (
    <View style={styles.list}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.listCard}>
          <View style={styles.listHead}>
            <Bone style={styles.listTitle} />
            <Bone style={styles.listMeta} />
          </View>
          <View style={styles.listThumbs}>
            <Bone style={styles.listThumb} />
            <Bone style={styles.listThumb} />
            <Bone style={styles.listThumb} />
            <Bone style={styles.listThumb} />
          </View>
          <Bone style={styles.listFooter} />
        </View>
      ))}
    </View>
  );
}

/** Bloques del inicio mientras llega outfit y visitas. */
export function HomeSkeleton() {
  useTheme();
  return (
    <View style={styles.home}>
      <View style={styles.homeBlock}>
        <Bone style={styles.homeKicker} />
        <Bone style={styles.homeTitle} />
        <Bone style={styles.homeBody} />
        <View style={styles.homeGrid}>
          <Bone style={styles.homeTile} />
          <Bone style={styles.homeTile} />
          <Bone style={styles.homeTile} />
          <Bone style={styles.homeTile} />
        </View>
        <Bone style={styles.homeButton} />
      </View>
      <Bone style={styles.homeSection} />
      <Bone style={styles.homeFeature} />
    </View>
  );
}

const styles = StyleSheet.create({
  bone: {
    backgroundColor: colors.surfaceRaised,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  card: {
    width: "47%",
    borderRadius: radius.group,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  photo: {
    width: "100%",
    aspectRatio: 0.85,
  },
  meta: {
    padding: 10,
    gap: 8,
  },
  lineWide: {
    height: 12,
    width: "78%",
    borderRadius: 6,
  },
  lineNarrow: {
    height: 10,
    width: "52%",
    borderRadius: 5,
  },
  button: {
    height: 32,
    width: "100%",
    borderRadius: radius.control,
    marginTop: 4,
  },
  list: {
    gap: 12,
  },
  listCard: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 12,
  },
  listHead: {
    gap: 8,
  },
  listTitle: {
    height: 14,
    width: "62%",
    borderRadius: 7,
  },
  listMeta: {
    height: 10,
    width: "38%",
    borderRadius: 5,
  },
  listThumbs: {
    flexDirection: "row",
    gap: 8,
  },
  listThumb: {
    width: 56,
    height: 68,
    borderRadius: 8,
  },
  listFooter: {
    height: 10,
    width: "88%",
    borderRadius: 5,
  },
  home: {
    gap: 18,
  },
  homeBlock: {
    gap: 12,
    padding: 16,
    borderRadius: radius.group,
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
  },
  homeKicker: {
    height: 10,
    width: 120,
    borderRadius: 5,
  },
  homeTitle: {
    height: 18,
    width: "70%",
    borderRadius: 8,
  },
  homeBody: {
    height: 12,
    width: "92%",
    borderRadius: 6,
  },
  homeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
  },
  homeTile: {
    width: "47%",
    height: 96,
    borderRadius: 12,
  },
  homeButton: {
    height: 46,
    width: "100%",
    borderRadius: radius.control,
    marginTop: 4,
  },
  homeSection: {
    height: 14,
    width: 140,
    borderRadius: 7,
  },
  homeFeature: {
    height: 120,
    width: "100%",
    borderRadius: radius.group,
  },
});
