import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { loginWithGoogle, type ApiProfile } from "../auth/api";
import { googleConfigured, useGoogleAuthRequest } from "../auth/googleAuth";
import { mountGoogleSignInButton } from "../auth/googleWeb";
import { GoogleMark } from "./GoogleMark";
import { colors, liveStyles, radius, type } from "../theme/ios";
import { useTheme } from "../theme/ThemeContext";

type Props = {
  label?: string;
  onSuccess: (profile: ApiProfile) => void | Promise<void>;
  onError?: (message: string) => void;
  disabled?: boolean;
};

/** Montar solo en pantallas de auth: no cargar Expo Auth en el boot. */
export function GoogleSignInButton({
  label = "Continuar con Google",
  onSuccess,
  onError,
  disabled,
}: Props) {
  useTheme();
  const [busy, setBusy] = useState(false);
  const isWeb = Platform.OS === "web";
  const webHostRef = useRef<View>(null);
  const onTokenRef = useRef<(idToken: string) => void>(() => {});
  const [request, response, promptAsync] = useGoogleAuthRequest();

  useEffect(() => {
    if (isWeb || !response) return;
    if (response.type === "error") {
      const code = response.params?.error || response.errorCode || "";
      const redirect = request?.redirectUri;
      if (code.includes("redirect_uri") || code === "redirect_uri_mismatch") {
        onError?.(
          redirect
            ? `Google bloqueó el acceso. En el cliente Web de Google Cloud agrega este URI exacto: ${redirect}`
            : "Google bloqueó el acceso: la dirección de retorno no está autorizada.",
        );
        return;
      }
      onError?.(response.params?.error_description || "Google no dejó entrar.");
      return;
    }
    if (response.type !== "success") return;
    const idToken = response.params.id_token;
    if (!idToken) {
      onError?.("Google no devolvió token.");
      return;
    }
    void finishWithIdToken(idToken);
  }, [response, isWeb]);

  async function finishWithIdToken(idToken: string) {
    setBusy(true);
    try {
      const profile = await loginWithGoogle({ idToken });
      await onSuccess(profile);
    } catch (cause) {
      onError?.(cause instanceof Error ? cause.message : "No se pudo entrar con Google.");
    } finally {
      setBusy(false);
    }
  }

  onTokenRef.current = (idToken: string) => {
    void finishWithIdToken(idToken);
  };

  useEffect(() => {
    if (!isWeb) return;
    const parent = webHostRef.current as unknown as HTMLElement | null;
    if (!parent) return;
    let alive = true;
    void mountGoogleSignInButton(parent, (idToken) => {
      if (alive) onTokenRef.current(idToken);
    }).catch((cause) => {
      if (!alive) return;
      onError?.(cause instanceof Error ? cause.message : "Google no está listo.");
    });
    return () => {
      alive = false;
    };
  }, [isWeb, onError]);

  async function onPress() {
    if (!googleConfigured()) {
      onError?.("Falta configurar Google en .env");
      return;
    }
    try {
      await promptAsync();
    } catch (cause) {
      onError?.(cause instanceof Error ? cause.message : "Google no está listo.");
    }
  }

  if (isWeb) {
    return (
      <View ref={webHostRef} style={[styles.webHost, (disabled || busy) && styles.pressed]} />
    );
  }

  return (
    <Pressable
      onPress={() => void onPress()}
      disabled={disabled || busy || !request}
      style={({ pressed }) => [styles.btn, (pressed || busy) && styles.pressed]}
    >
      <View style={styles.row}>
        <GoogleMark size={18} />
        <Text style={styles.label}>{busy ? "Entrando…" : label}</Text>
      </View>
    </Pressable>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    btn: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.separator,
      backgroundColor: colors.surfaceRaised,
      borderRadius: radius.pill,
      minHeight: 52,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 18,
    },
    pressed: { opacity: 0.85 },
    webHost: {
      width: "100%",
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    label: { ...type.body, color: colors.label, fontWeight: "600" },
  }),
);
