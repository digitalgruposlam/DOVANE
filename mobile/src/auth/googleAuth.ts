import { useEffect } from "react";
import { Platform } from "react-native";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";
const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? "";
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "";

/** Redirect nativo que usa expo-auth-session + Google en builds standalone. */
const ANDROID_NATIVE_REDIRECT = "com.dovane.app:/oauthredirect";
const IOS_NATIVE_REDIRECT = "com.dovane.app:/oauthredirect";

function isPrivateHost(hostname: string) {
  if (hostname === "127.0.0.1" || hostname === "0.0.0.0") return true;
  if (/^10\.\d+\.\d+\.\d+$/.test(hostname)) return true;
  if (/^192\.168\.\d+\.\d+\.\d+$/.test(hostname)) return true;
  return /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(hostname);
}

/** Google rechaza en http cualquier IP de la red. Esas se cambian a localhost. */
function webRedirectUri() {
  if (typeof window === "undefined") return "http://localhost:8081";
  const url = new URL(window.location.origin);
  if (isPrivateHost(url.hostname)) url.hostname = "localhost";
  return url.origin;
}

export function useGoogleAuthRequest() {
  useEffect(() => {
    if (Platform.OS === "web") return;
    try {
      WebBrowser.maybeCompleteAuthSession();
    } catch {
      // Runtime nativo aún no listo.
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);

  // En web usamos GIS (googleWeb.ts). Aquí solo nativo.
  const nativeRedirect =
    Platform.OS === "ios" ? IOS_NATIVE_REDIRECT : ANDROID_NATIVE_REDIRECT;

  return Google.useIdTokenAuthRequest(
    {
      clientId: webClientId || undefined,
      webClientId: webClientId || undefined,
      androidClientId: androidClientId || undefined,
      iosClientId: iosClientId || undefined,
      // Evita que Expo web pelee por redirect_uri; el botón web no usa este hook.
      redirectUri: Platform.OS === "web" ? webRedirectUri() : undefined,
      selectAccount: true,
    },
    Platform.OS === "web"
      ? { preferLocalhost: true }
      : {
          scheme: "com.dovane.app",
          path: "oauthredirect",
          native: nativeRedirect,
        },
  );
}

export function googleConfigured() {
  return Boolean(
    webClientId ||
      (Platform.OS === "android" && androidClientId) ||
      (Platform.OS === "ios" && iosClientId),
  );
}
