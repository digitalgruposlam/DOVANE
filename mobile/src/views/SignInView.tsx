import { useTheme } from "../theme/ThemeContext";
import { ComponentProps, lazy, ReactNode, Suspense, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { loginWithEmail } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { sessionFromProfile } from "../auth/sessionFromProfile";
import { PillButton, ScreenShell } from "../components/ScreenShell";
import { RootStackParamList } from "../navigation/types";
import { colors, radius, type, liveStyles } from "../theme/ios";

const GoogleSignInButton = lazy(() =>
  import("../components/GoogleSignInButton").then((mod) => ({
    default: mod.GoogleSignInButton,
  })),
);

type Props = NativeStackScreenProps<RootStackParamList, "SignIn">;

export default function SignInView({ navigation }: Props) {
  useTheme();
  const { setSession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const canContinue = emailOk && password.length > 0;

  async function enterWithProfile(profile: Awaited<ReturnType<typeof loginWithEmail>>) {
    const session = sessionFromProfile(profile);
    await setSession(session);
    navigation.reset({
      index: 0,
      routes: [
        {
          name: session.onboarded ? "Home" : "BodyMetrics",
          params: { name: session.name },
        },
      ],
    });
  }

  async function signIn() {
    if (!canContinue || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await loginWithEmail({
        email: email.trim().toLowerCase(),
        password,
      });
      await enterWithProfile(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo iniciar sesión.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenShell
      title="Iniciar sesión"
      onBack={() => navigation.goBack()}
      footer={
        <View style={styles.footer}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PillButton
            label={busy ? "Entrando…" : "Iniciar sesión"}
            disabled={!canContinue || busy}
            onPress={signIn}
          />
          <Text style={styles.or}>o</Text>
          <Suspense fallback={<View style={styles.googleFallback} />}>
            <GoogleSignInButton
              disabled={busy}
              onError={setError}
              onSuccess={(profile) => enterWithProfile(profile)}
            />
          </Suspense>
        </View>
      }
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <Field
            label="Correo"
            required
            value={email}
            onChangeText={setEmail}
            placeholder="tu@correo.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <Field
            label="Contraseña"
            required
            value={password}
            onChangeText={setPassword}
            placeholder="Tu contraseña"
            secureTextEntry={!showPassword}
            textContentType="password"
            trailing={
              <Pressable onPress={() => setShowPassword((current) => !current)} hitSlop={8}>
                <Text style={styles.reveal}>{showPassword ? "Ocultar" : "Mostrar"}</Text>
              </Pressable>
            }
          />
          <Pressable onPress={() => navigation.navigate("SignUpMethod")} style={styles.create}>
            <Text style={styles.createText}>¿No tienes cuenta? Crear cuenta</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenShell>
  );
}

function Field({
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

const styles = liveStyles(() =>
  StyleSheet.create({
    flex: { flex: 1 },
    scroll: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24, gap: 18 },
    block: { gap: 8 },
    label: { ...type.footnote, color: colors.secondary },
    required: { color: colors.tertiary },
    box: {
      minHeight: 52,
      borderRadius: radius.control,
      backgroundColor: colors.surfaceRaised,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.separator,
      paddingHorizontal: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    input: { flex: 1, ...type.body, color: colors.label, paddingVertical: 12 },
    reveal: { ...type.footnote, color: colors.secondary },
    create: { marginTop: 4 },
    createText: { ...type.callout, color: colors.secondary },
    footer: { gap: 12, paddingHorizontal: 24, paddingBottom: 8 },
    error: { ...type.footnote, color: colors.danger, textAlign: "center" },
    or: { ...type.footnote, textAlign: "center", color: colors.tertiary },
    googleFallback: { height: 52 },
  }),
);
