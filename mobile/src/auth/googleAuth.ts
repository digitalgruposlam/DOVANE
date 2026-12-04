import { useEffect } from "react";
import { Platform } from "react-native";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";
const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? "";
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "";

function isPrivateHost(hostname: string) {
  if (hostname === "127.0.0.1" || hostname === "0.0.0.0") return true;
  if (/^10\.\d+\.\d+\.\d+$/.test(hostname)) return true;
  if (/^192\.168\.\d+\.\d+\.\d+$/.test(hostname)) return true;
  return /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(hostname);
}

/** Google rechaza en http cualquier IP de la red. Esas se cambian a localhost, que sí se puede autorizar. */
function webRedirectUri() {
  if (typeof window === "undefined") return "http://localhost:8081";
  const url = new URL(window.location.origin);
  if (isPrivateHost(url.hostname)) url.hostname = "localhost";
  return url.origin;
}

export function useGoogleAuthRequest() {
  useEffect(() => {
    try {
      WebBrowser.maybeCompleteAuthSession();
    } catch {
      // Runtime nativo aún no listo.
    }
  }, []);

  const redirectUri = Platform.OS === "web" ? webRedirectUri() : undefined;

  return Google.useIdTokenAuthRequest(
    {
      clientId: webClientId || undefined,
      webClientId: webClientId || undefined,
      androidClientId: androidClientId || undefined,
      iosClientId: iosClientId || undefined,
      redirectUri,
      selectAccount: true,
    },
    {
      scheme: "dovane",
      path: "oauthredirect",
      preferLocalhost: true,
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
