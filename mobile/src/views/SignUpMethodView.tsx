import { useTheme } from "../theme/ThemeContext";
import { lazy, Suspense, useState } from "react";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../auth/AuthContext";
import { sessionFromProfile } from "../auth/sessionFromProfile";
import { RootStackParamList } from "../navigation/types";
import { colors, fontFamily, radius, type, liveStyles } from "../theme/ios";

const GoogleSignInButton = lazy(() =>
  import("../components/GoogleSignInButton").then((mod) => ({
    default: mod.GoogleSignInButton,
  })),
);

type Props = NativeStackScreenProps<RootStackParamList, "SignUpMethod">;

export default function SignUpMethodView({ navigation }: Props) {
  useTheme();
  const insets = useSafeAreaInsets();
  const { setSession } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <View style={styles.screen}>
      <View style={[styles.column, { paddingTop: insets.top + 4 }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.back}
          hitSlop={10}
        >
          <Text style={styles.chevron}>‹</Text>
        </Pressable>

        <Text style={styles.title}>Crear cuenta</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.spacer} />

        <View style={[styles.actions, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <Suspense fallback={<View style={styles.googleFallback} />}>
            <GoogleSignInButton
              label={busy ? "Conectando…" : "Continuar con Google"}
              disabled={busy}
              onError={setError}
              onSuccess={async (profile) => {
                setBusy(true);
                try {
                  const session = sessionFromProfile(profile);
                  const next = { ...session, onboarded: false as const };
                  await setSession(next);
                  const routeName = next.metrics
                    ? next.dressPreference
                      ? "StylePhotos"
                      : "DressPreference"
                    : "BodyMetrics";
                  navigation.reset({
                    index: 0,
                    routes: [
                      {
                        name: routeName,
                        params: { name: session.name },
                      },
                    ],
                  });
                } finally {
                  setBusy(false);
                }
              }}
            />
          </Suspense>

          <Text style={styles.or}>o</Text>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => navigation.navigate("SignUpForm", { method: "email" })}
            style={({ pressed }) => [styles.button, styles.email, pressed && styles.pressed]}
          >
            <Text style={styles.emailLabel}>Continuar con correo</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      alignItems: "center",
    },
    column: {
      flex: 1,
      width: "100%",
      maxWidth: 430,
      backgroundColor: colors.bg,
    },
    back: {
      width: 44,
      height: 44,
      marginLeft: 6,
      alignItems: "center",
      justifyContent: "center",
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
    error: {
      ...type.callout,
      color: colors.danger,
      paddingHorizontal: 24,
      marginTop: 10,
    },
    spacer: { flex: 1 },
    actions: {
      paddingHorizontal: 24,
      gap: 14,
    },
    button: {
      height: 52,
      borderRadius: radius.control,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 10,
    },
    email: {
      backgroundColor: colors.label,
    },
    emailLabel: {
      ...type.headline,
      color: colors.bg,
    },
    or: {
      ...type.footnote,
      textAlign: "center",
    },
    pressed: { opacity: 0.82 },
    googleFallback: { height: 52 },
  }),
);
