import { useTheme } from "../theme/ThemeContext";
import { useEffect, useRef } from "react";
import { Animated, Modal, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, type, liveStyles } from "../theme/ios";

type SavedToastProps = {
  visible: boolean;
  message: string;
  onHide?: () => void;
};

export function SavedToast({ visible, message, onHide }: SavedToastProps) {
  useTheme();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-12)).current;

  useEffect(() => {
    if (!visible) {
      opacity.setValue(0);
      translateY.setValue(-12);
      return;
    }

    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(translateY, { toValue: 0, friction: 8, tension: 120, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: -10, duration: 220, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) onHide?.();
      });
    }, 2200);

    return () => clearTimeout(timer);
  }, [visible, message, opacity, translateY, onHide]);

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent>
      <View pointerEvents="none" style={styles.root}>
        <Animated.View
          style={[
            styles.toast,
            {
              marginTop: insets.top + 10,
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          <Text style={styles.text}>{message}</Text>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
  },
  toast: {
    maxWidth: 340,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderCurve: "continuous",
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  },
  text: {
    ...type.headline,
    fontSize: 14,
    textAlign: "center",
  },
}));
