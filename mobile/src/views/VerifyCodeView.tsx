import { useTheme } from "../theme/ThemeContext";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { resendEmailCode, verifyEmailCode } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { DEFAULT_TOKENS } from "../auth/session";
import { PillButton, ScreenShell } from "../components/ScreenShell";
import { RootStackParamList } from "../navigation/types";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "VerifyCode">;

export default function VerifyCodeView({ navigation, route }: Props) {
  useTheme();
  const { setSession } = useAuth();
  const { email, name, birthDate } = route.params;
  const inputRef = useRef<TextInput>(null);
  const lock = useRef(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function verify(nextCode = code) {
    if (nextCode.length !== 6 || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await verifyEmailCode({ email, code: nextCode });
      const nextName = result.name || name;
      await setSession({
        name: nextName,
        email,
        birthDate: result.birthDate || birthDate,
        tokens: DEFAULT_TOKENS,
        onboarded: false,
      });
      navigation.reset({
        index: 0,
        routes: [{ name: "StylePhotos", params: { name: nextName } }],
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ese código no es.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function resend() {
    setError("");
    setInfo("");
    try {
      await resendEmailCode(email);
      setCode("");
      setInfo("Te enviamos otro código.");
      inputRef.current?.focus();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo reenviar.");
    }
  }

  return (
    <ScreenShell
      title="Código"
      subtitle={`Lo enviamos a ${email}`}
      onBack={() => navigation.goBack()}
      footer={
        <View style={styles.footer}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {info ? <Text style={styles.info}>{info}</Text> : null}
          <PillButton
            label={busy ? "Verificando…" : "Confirmar"}
            disabled={code.length !== 6 || busy}
            onPress={() => verify()}
          />
          <Pressable onPress={resend} style={styles.resend}>
            <Text style={styles.resendText}>Reenviar código</Text>
          </Pressable>
        </View>
      }
    >
      <Pressable style={styles.boxes} onPress={() => inputRef.current?.focus()}>
        {Array.from({ length: 6 }, (_, index) => {
          const digit = code[index] ?? "";
          const active = code.length === index;
          return (
            <View key={index} style={[styles.box, active && styles.boxActive]}>
              <Text style={styles.digit}>{digit}</Text>
            </View>
          );
        })}
        <TextInput
          ref={inputRef}
          value={code}
          onChangeText={(value) => {
            const next = value.replace(/\D/g, "").slice(0, 6);
            setCode(next);
            setError("");
            if (next.length === 6) verify(next);
          }}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoFocus
          style={styles.hiddenInput}
          caretHidden
        />
      </Pressable>
    </ScreenShell>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  boxes: {
    position: "relative",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    marginTop: 40,
  },
  box: {
    width: 46,
    height: 56,
    borderRadius: radius.group,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  boxActive: {
    borderWidth: 1.5,
    borderColor: colors.label,
  },
  digit: {
    ...type.title2,
    fontSize: 26,
  },
  hiddenInput: {
    position: "absolute",
    left: 24,
    right: 24,
    height: 56,
    opacity: 0.02,
    color: "transparent",
  },
  footer: { gap: 8 },
  error: {
    ...type.footnote,
    color: colors.danger,
    textAlign: "center",
  },
  info: {
    ...type.footnote,
    color: colors.secondary,
    textAlign: "center",
  },
  resend: {
    alignItems: "center",
    paddingVertical: 10,
  },
  resendText: {
    ...type.headline,
    color: colors.link,
  },
}));
