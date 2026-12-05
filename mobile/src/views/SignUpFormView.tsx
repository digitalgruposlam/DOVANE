import { useTheme } from "../theme/ThemeContext";
import { ComponentProps, ReactNode, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { startEmailSignUp } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { passwordIsValid } from "../auth/passwordRules";
import { DEFAULT_TOKENS } from "../auth/session";
import { PasswordMeter } from "../components/PasswordMeter";
import { PillButton, ScreenShell } from "../components/ScreenShell";
import { RootStackParamList } from "../navigation/types";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "SignUpForm">;

function maskDate(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  let masked = digits.slice(0, 2);
  if (digits.length > 2) masked += `/${digits.slice(2, 4)}`;
  if (digits.length > 4) masked += `/${digits.slice(4, 8)}`;
  return masked;
}

function toIsoDate(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  const monthText = String(month).padStart(2, "0");
  const dayText = String(day).padStart(2, "0");
  return `${year}-${monthText}-${dayText}`;
}

function ageFromIso(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDelta = today.getMonth() + 1 - month;
  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < day)) age -= 1;
  return age;
}

export default function SignUpFormView({ navigation, route }: Props) {
  useTheme();
  const { setSession } = useAuth();
  const isEmail = route.params.method === "email";
  const [name, setName] = useState("");
  const [birth, setBirth] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const birthIso = toIsoDate(birth);
  const birthError =
    birth.length === 10 && (!birthIso || ageFromIso(birthIso) > 120)
      ? "Usa una fecha real."
      : birthIso && ageFromIso(birthIso) < 13
        ? "Necesitas tener al menos 13 años."
        : "";
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const confirmTouched = confirm.length > 0;
  const confirmOk = password === confirm;
  const nameOk = name.trim().length >= 2;
  const canContinue =
    nameOk &&
    Boolean(birthIso) &&
    !birthError &&
    (!isEmail || (emailOk && passwordIsValid(password) && confirmOk));

  async function continueSignUp() {
    if (!canContinue || !birthIso || busy) return;
    setError("");
    if (!isEmail) {
      const nextName = name.trim();
      await setSession({
        name: nextName,
        birthDate: birthIso,
        tokens: DEFAULT_TOKENS,
        onboarded: false,
      });
      navigation.reset({
        index: 0,
        routes: [{ name: "ProfilePhoto", params: { name: nextName } }],
      });
      return;
    }
    setBusy(true);
    try {
      await startEmailSignUp({
        name: name.trim(),
        birthDate: birthIso,
        email: email.trim().toLowerCase(),
        password,
      });
      navigation.navigate("VerifyCode", {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        birthDate: birthIso,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo crear la cuenta.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenShell
      title={isEmail ? "Tus datos" : "Sobre ti"}
      onBack={() => navigation.goBack()}
      footer={
        <View style={styles.footer}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PillButton
            label={busy ? "Enviando código…" : "Continuar"}
            disabled={!canContinue || busy}
            onPress={continueSignUp}
          />
        </View>
      }
    >
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <LabeledField
          label="Nombre"
          required
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
        />
        <LabeledField
          label="Fecha de nacimiento"
          required
          value={birth}
          onChangeText={(value) => setBirth(maskDate(value))}
          placeholder="DD/MM/AAAA"
          keyboardType="number-pad"
        />
        {birthError ? <Text style={styles.fieldError}>{birthError}</Text> : null}

        {isEmail ? (
          <>
            <LabeledField
              label="Correo"
              required
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              onFocus={() => {
                requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 120, animated: true }));
              }}
            />
            <LabeledField
              label="Contraseña"
              required
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              onFocus={() => {
                setPasswordFocused(true);
                requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 220, animated: true }));
              }}
              textContentType="newPassword"
              trailing={
                <Pressable onPress={() => setShowPassword((current) => !current)} hitSlop={8}>
                  <Text style={styles.reveal}>{showPassword ? "Ocultar" : "Mostrar"}</Text>
                </Pressable>
              }
            />
            <LabeledField
              label="Confirmar contraseña"
              required
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry={!showPassword}
              textContentType="newPassword"
              onFocus={() => {
                requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
              }}
            />
            {confirmTouched ? (
              <Text style={[styles.match, confirmOk ? styles.matchOk : styles.matchBad]}>
                {confirmOk ? "Las contraseñas coinciden" : "Las contraseñas no coinciden"}
              </Text>
            ) : null}
            {passwordFocused || password.length > 0 ? <PasswordMeter password={password} /> : null}
          </>
        ) : null}
      </ScrollView>
    </ScreenShell>
  );
}

function LabeledField({
  label,
  required = false,
  trailing,
  ...input
}: {
  label: string;
  required?: boolean;
  trailing?: ReactNode;
} & ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.block}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> (Requerido)</Text> : null}
      </Text>
      <View style={styles.box}>
        <TextInput
          placeholderTextColor={colors.tertiary}
          style={styles.input}
          selectionColor={colors.label}
          {...input}
        />
        {trailing}
      </View>
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
    gap: 22,
  },
  block: {
    gap: 8,
  },
  label: {
    ...type.headline,
    fontSize: 15,
    letterSpacing: -0.2,
  },
  required: {
    ...type.callout,
    fontSize: 15,
    color: colors.secondary,
    fontWeight: "400",
  },
  box: {
    minHeight: 52,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    ...type.body,
    flex: 1,
    paddingVertical: 14,
    color: colors.label,
  },
  reveal: {
    ...type.headline,
    color: colors.link,
    fontSize: 15,
  },
  fieldError: {
    ...type.footnote,
    color: colors.danger,
    marginTop: -10,
  },
  match: {
    ...type.footnote,
    marginTop: -8,
    fontWeight: "500",
  },
  matchOk: { color: colors.success },
  matchBad: { color: colors.danger },
  footer: { gap: 10 },
  error: {
    ...type.footnote,
    color: colors.danger,
    textAlign: "center",
  },
}));
