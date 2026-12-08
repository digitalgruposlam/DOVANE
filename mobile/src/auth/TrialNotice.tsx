import { createContext, ReactNode, useContext, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { ApiError } from "./api";
import { useAuth } from "./AuthContext";
import { useTheme } from "../theme/ThemeContext";
import { colors, radius, type } from "../theme/ios";

type TrialCode = "trial_empty" | "trial_shop_text" | "trial_shop_photo" | "trial_short";

type TrialNoticeValue = {
  noteSpend: (tokens?: number) => Promise<void>;
  explainTrial: (error: unknown) => boolean;
  guardTokens: (cost: number) => boolean;
};

const TrialNoticeContext = createContext<TrialNoticeValue | null>(null);

function copyFor(code: TrialCode, tokens: number) {
  if (code === "trial_shop_text") {
    return "Ya usaste las 5 búsquedas de la prueba. Contacta al desarrollador.";
  }
  if (code === "trial_shop_photo") {
    return "Ya usaste la búsqueda con foto de la prueba. Contacta al desarrollador.";
  }
  if (code === "trial_short" && tokens > 0) {
    return `No te alcanzan los tokens de prueba para esto. Te quedan ${tokens}. Contacta al desarrollador.`;
  }
  return "Se acabaron los tokens de prueba. Contacta al desarrollador.";
}

export function TrialNoticeProvider({ children }: { children: ReactNode }) {
  const { session, setSession } = useAuth();
  useTheme();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState(copyFor("trial_empty", 0));

  async function applyTokens(tokens: number) {
    if (!session) return;
    await setSession({ ...session, tokens });
  }

  function show(code: TrialCode, tokens: number) {
    setBody(copyFor(code, tokens));
    setOpen(true);
  }

  const value: TrialNoticeValue = {
    noteSpend: async (tokens) => {
      if (typeof tokens !== "number" || !Number.isFinite(tokens)) return;
      const next = Math.max(0, Math.round(tokens));
      await applyTokens(next);
      if (next <= 0) show("trial_empty", 0);
    },
    explainTrial: (error) => {
      if (!(error instanceof ApiError)) return false;
      if (typeof error.tokens === "number") void applyTokens(error.tokens);
      if (
        error.code !== "trial_empty" &&
        error.code !== "trial_shop_text" &&
        error.code !== "trial_shop_photo"
      ) {
        return false;
      }
      const tokens = typeof error.tokens === "number" ? error.tokens : session?.tokens ?? 0;
      if (error.code === "trial_empty" && tokens > 0) show("trial_short", tokens);
      else show(error.code, tokens);
      return true;
    },
    guardTokens: (cost) => {
      const left = session?.tokens ?? 0;
      if (left >= cost) return false;
      if (left <= 0) show("trial_empty", 0);
      else show("trial_short", left);
      return true;
    },
  };

  return (
    <TrialNoticeContext.Provider value={value}>
      {children}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.root}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={[styles.card, { backgroundColor: colors.surfaceRaised }]}>
            <Text style={[styles.title, { color: colors.label }]}>Tokens de prueba</Text>
            <Text style={[styles.body, { color: colors.secondary }]}>{body}</Text>
            <Pressable
              onPress={() => setOpen(false)}
              style={({ pressed }) => [styles.button, { backgroundColor: colors.label }, pressed && styles.pressed]}
            >
              <Text style={[styles.buttonText, { color: colors.bg }]}>Entendido</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </TrialNoticeContext.Provider>
  );
}

export function useTrialNotice() {
  const value = useContext(TrialNoticeContext);
  if (!value) {
    throw new Error("useTrialNotice necesita TrialNoticeProvider");
  }
  return value;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: radius.group,
    padding: 22,
    gap: 12,
  },
  title: {
    ...type.headline,
  },
  body: {
    ...type.body,
    lineHeight: 22,
  },
  button: {
    marginTop: 6,
    minHeight: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    ...type.headline,
    fontSize: 16,
  },
  pressed: {
    opacity: 0.82,
  },
});
