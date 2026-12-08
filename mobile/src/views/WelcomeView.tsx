import { useTheme } from "../theme/ThemeContext";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { colors, fontFamily, radius, type, liveStyles } from "../theme/ios";

const LINES = [
  "Viste con intención",
  "Equilibra el outfit",
  "Conoce tu color",
  "Arma tu semana",
];

const nativeDriver = Platform.OS !== "web";

function LetterLine({ text }: { text: string }) {
  const letters = Array.from(text);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress]);

  return (
    <View style={styles.line}>
      {letters.map((letter, index) => {
        const start = index / letters.length;
        const end = (index + 1) / letters.length;
        const range =
          index === 0
            ? { inputRange: [0, end, 1], outputRange: [0, 1, 1] }
            : end >= 1
              ? { inputRange: [0, start, 1], outputRange: [0, 0, 1] }
              : { inputRange: [0, start, end, 1], outputRange: [0, 0, 1, 1] };
        const reveal = progress.interpolate({
          ...range,
          extrapolate: "clamp",
        });
        return (
          <Animated.Text
            key={`${text}-${index}`}
            style={[
              styles.letter,
              {
                opacity: reveal,
                transform: [
                  {
                    translateY: reveal.interpolate({
                      inputRange: [0, 1],
                      outputRange: [8, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            {letter === " " ? "\u00A0" : letter}
          </Animated.Text>
        );
      })}
    </View>
  );
}

type WelcomeViewProps = {
  onCreateAccount: () => void;
  onSignIn: () => void;
};

export default function WelcomeView({ onCreateAccount, onSignIn }: WelcomeViewProps) {
  const { mode } = useTheme();
  const [lineIndex, setLineIndex] = useState(0);
  const logo = useRef(new Animated.Value(0)).current;
  const float = useRef(new Animated.Value(0)).current;
  const linePresence = useRef(new Animated.Value(1)).current;
  const buttons = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(logo, {
      toValue: 1,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: nativeDriver,
    }).start();

    Animated.timing(buttons, {
      toValue: 1,
      duration: 700,
      delay: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: nativeDriver,
    }).start();

    const drift = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: nativeDriver,
        }),
        Animated.timing(float, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: nativeDriver,
        }),
      ]),
    );
    drift.start();
    return () => drift.stop();
  }, [buttons, float, logo]);

  useEffect(() => {
    const timer = setInterval(() => {
      Animated.timing(linePresence, {
        toValue: 0,
        duration: 260,
        useNativeDriver: nativeDriver,
      }).start(({ finished }) => {
        if (!finished) {
          return;
        }
        setLineIndex((current) => (current + 1) % LINES.length);
        linePresence.setValue(1);
      });
    }, 3200);

    return () => clearInterval(timer);
  }, [linePresence]);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.phone}>
        <View style={styles.hero}>
          <Animated.View
            style={{
              opacity: logo,
              transform: [
                {
                  translateY: Animated.add(
                    logo.interpolate({
                      inputRange: [0, 1],
                      outputRange: [16, 0],
                    }),
                    float.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -6],
                    }),
                  ),
                },
              ],
            }}
          >
            <View style={styles.logoFrame}>
              <Image
                source={require("../../assets/logo.png")}
                style={styles.logo}
                resizeMode="contain"
                tintColor={mode === "light" ? "#000000" : "#FFFFFF"}
                accessibilityLabel="DOVANE"
              />
            </View>
          </Animated.View>

          <Animated.View style={[styles.lineWrap, { opacity: linePresence }]}>
            <LetterLine key={lineIndex} text={LINES[lineIndex]} />
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.actions,
            {
              opacity: buttons,
              transform: [
                {
                  translateY: buttons.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={onCreateAccount}
            style={({ pressed }) => [styles.button, styles.buttonPrimary, pressed && styles.pressed]}
          >
            <Text style={styles.buttonPrimaryText}>Crear cuenta</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onSignIn}
            style={({ pressed }) => [styles.button, styles.buttonSecondary, pressed && styles.pressed]}
          >
            <Text style={styles.buttonSecondaryText}>Iniciar sesión</Text>
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
  },
  phone: {
    flex: 1,
    width: "100%",
    maxWidth: 430,
    backgroundColor: colors.bg,
    paddingTop: 36,
    paddingBottom: 34,
  },
  hero: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logoFrame: {
    width: 230,
    height: 168,
    overflow: "hidden",
    alignItems: "center",
  },
  logo: {
    width: 280,
    height: 280,
    marginTop: -52,
  },
  lineWrap: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  line: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  letter: {
    ...type.callout,
    color: colors.label,
    fontFamily,
  },
  actions: {
    paddingHorizontal: 16,
    gap: 10,
  },
  button: {
    height: 50,
    borderRadius: radius.control,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPrimary: {
    backgroundColor: colors.label,
  },
  buttonSecondary: {
    backgroundColor: colors.surface,
  },
  buttonPrimaryText: {
    ...type.headline,
    color: colors.bg,
  },
  buttonSecondaryText: {
    ...type.headline,
    color: colors.label,
  },
  pressed: {
    opacity: 0.65,
  },
}));
