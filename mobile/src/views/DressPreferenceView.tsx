import { useTheme } from "../theme/ThemeContext";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { saveUserProfile } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import {
  DRESS_PREFERENCE_OPTIONS,
  type DressPreference,
} from "../auth/dressPreference";
import { PillButton, ScreenShell } from "../components/ScreenShell";
import { RootStackParamList } from "../navigation/types";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "DressPreference">;

export default function DressPreferenceView({ navigation, route }: Props) {
  useTheme();
  const { session, setSession } = useAuth();
  const name = route.params?.name || session?.name || "Usuario";
  const [choice, setChoice] = useState<DressPreference | null>(
    session?.dressPreference ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function continueNext() {
    if (!choice || busy) return;
    setBusy(true);
    setError("");
    try {
      const nextSession = {
        name,
        email: session?.email,
        phone: session?.phone,
        birthDate: session?.birthDate,
        avatarUri: session?.avatarUri,
        tokens: session?.tokens,
        metrics: session?.metrics,
        dressPreference: choice,
        onboarded: false,
      };
      await setSession(nextSession);
      if (session?.email) {
        try {
          await saveUserProfile({
            email: session.email,
            name,
            dressPreference: choice,
            onboarded: false,
          });
        } catch {
          // Local ya quedó; sync después.
        }
      }
      navigation.reset({
        index: 0,
        routes: [{ name: "StylePhotos", params: { name, mode: "onboarding" } }],
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenShell
      title="Cómo te gusta vestir"
      subtitle="No pedimos tu género. Esto ayuda a VANE a recomendar prendas a tu gusto."
      onBack={() => navigation.goBack()}
      footer={
        <View style={styles.footer}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PillButton
            label={busy ? "Guardando…" : "Continuar"}
            disabled={!choice || busy}
            onPress={() => void continueNext()}
          />
        </View>
      }
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {DRESS_PREFERENCE_OPTIONS.map((option) => {
          const selected = choice === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => setChoice(option.value)}
              style={({ pressed }) => [
                styles.card,
                selected && styles.cardSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.cardTitle, selected && styles.cardTitleOn]}>
                {option.title}
              </Text>
              <Text style={styles.cardSubtitle}>{option.subtitle}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </ScreenShell>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    flex: { flex: 1 },
    body: {
      paddingHorizontal: 24,
      paddingTop: 20,
      paddingBottom: 24,
      gap: 12,
    },
    card: {
      borderRadius: radius.group,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      paddingVertical: 16,
      gap: 4,
    },
    cardSelected: {
      borderColor: colors.label,
      backgroundColor: colors.surfaceRaised,
    },
    cardTitle: {
      ...type.headline,
      color: colors.label,
    },
    cardTitleOn: {
      fontWeight: "700",
    },
    cardSubtitle: {
      ...type.footnote,
      color: colors.secondary,
    },
    footer: { gap: 8 },
    error: {
      ...type.footnote,
      color: colors.danger,
      textAlign: "center",
    },
    pressed: { opacity: 0.85 },
  }),
);
