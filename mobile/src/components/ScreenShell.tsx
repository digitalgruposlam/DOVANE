import { useTheme } from "../theme/ThemeContext";
import { ReactNode, useEffect, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fontFamily, radius, type, liveStyles } from "../theme/ios";

type ScreenShellProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

export function ScreenShell({ title, subtitle, onBack, children, footer }: ScreenShellProps) {
  useTheme();
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const keyboardPad =
    keyboardHeight > 0 ? Math.max(0, keyboardHeight - Math.max(insets.bottom, 0)) : 0;

  return (
    <View style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
      >
        <View
          style={[
            styles.column,
            {
              paddingTop: insets.top + 4,
              paddingBottom: keyboardPad,
            },
          ]}
        >
          {onBack ? (
            <Pressable accessibilityRole="button" onPress={onBack} style={styles.back} hitSlop={10}>
              <Text style={styles.chevron}>‹</Text>
            </Pressable>
          ) : (
            <View style={styles.backSpacer} />
          )}
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.body}>{children}</View>
          {footer ? (
            <View
              style={[
                styles.footer,
                {
                  paddingBottom:
                    keyboardPad > 0 ? 10 : Math.max(insets.bottom, 18),
                },
              ]}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

export function PillButton({
  label,
  onPress,
  tone = "primary",
  disabled = false,
  accent,
}: {
  label: string;
  onPress: () => void;
  tone?: "primary" | "secondary";
  disabled?: boolean;
  /** Si se pasa (p. ej. dorado VANE), tinte del botón primario. */
  accent?: string;
}) {
  const primaryBg = accent ?? colors.label;
  const primaryText = colors.bg;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        tone === "primary" ? styles.pillPrimary : styles.pillSecondary,
        tone === "primary" && { backgroundColor: disabled ? colors.surfaceRaised : primaryBg },
        tone === "secondary" && disabled ? styles.pillDisabled : null,
        pressed && !disabled && styles.pillPressed,
      ]}
    >
      <Text
        style={[
          styles.pillText,
          tone === "primary" && { color: disabled ? colors.tertiary : primaryText },
          tone === "secondary" && styles.pillTextSecondary,
          tone === "secondary" && accent ? { color: accent } : null,
          tone === "secondary" && disabled ? { color: colors.tertiary } : null,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      alignItems: "center",
    },
    flex: {
      flex: 1,
      width: "100%",
    },
    column: {
      flex: 1,
      width: "100%",
      maxWidth: 430,
      backgroundColor: colors.bg,
      alignSelf: "center",
    },
    back: {
      width: 44,
      height: 44,
      marginLeft: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    backSpacer: {
      height: 44,
    },
    chevron: {
      color: colors.label,
      fontFamily,
      fontSize: 34,
      lineHeight: 36,
      fontWeight: "300",
      marginTop: -2,
    },
    title: {
      ...type.largeTitle,
      paddingHorizontal: 24,
      marginTop: 2,
    },
    subtitle: {
      ...type.callout,
      paddingHorizontal: 24,
      marginTop: 8,
    },
    body: {
      flex: 1,
    },
    footer: {
      paddingHorizontal: 16,
      gap: 10,
    },
    pill: {
      height: 52,
      borderRadius: radius.pill,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
    },
    pillPrimary: {
      backgroundColor: colors.label,
    },
    pillSecondary: {
      backgroundColor: colors.surface,
    },
    pillDisabled: {
      opacity: 0.55,
    },
    pillPressed: {
      opacity: 0.75,
    },
    pillText: {
      ...type.headline,
      color: colors.bg,
    },
    pillTextSecondary: {
      color: colors.label,
    },
  }),
);
