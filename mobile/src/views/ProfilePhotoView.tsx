import { useTheme } from "../theme/ThemeContext";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { saveUserProfile, uploadImage } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { PillButton, ScreenShell } from "../components/ScreenShell";
import { RootStackParamList } from "../navigation/types";
import { colors, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "ProfilePhoto">;

export default function ProfilePhotoView({ navigation, route }: Props) {
  useTheme();
  const { name } = route.params;
  const { session, setSession } = useAuth();
  const [uri, setUri] = useState<string | undefined>(session?.avatarUri);
  const [busy, setBusy] = useState(false);
  const [pendingBase64, setPendingBase64] = useState<string | null>(null);
  const [pendingMime, setPendingMime] = useState("image/jpeg");

  async function pickPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1],
      base64: true,
    });
    if (result.canceled || !result.assets[0]) return;
    setUri(result.assets[0].uri);
    setPendingBase64(result.assets[0].base64 ?? null);
    setPendingMime(result.assets[0].mimeType ?? "image/jpeg");
  }

  async function goNext(nextUri?: string) {
    if (busy) return;
    setBusy(true);
    try {
      let avatarUri = nextUri;
      if (nextUri && pendingBase64) {
        try {
          const uploaded = await uploadImage({
            imageBase64: pendingBase64,
            mimeType: pendingMime,
            folder: "dovane/avatars",
          });
          avatarUri = uploaded.url;
        } catch {
          // Si Cloudinary falla, seguimos con URI local.
        }
      }
      await setSession({
        name,
        email: session?.email,
        phone: session?.phone,
        birthDate: session?.birthDate,
        avatarUri,
        metrics: session?.metrics,
        dressPreference: session?.dressPreference,
        tokens: session?.tokens,
        onboarded: true,
      });
      if (session?.email) {
        try {
          await saveUserProfile({
            email: session.email,
            name,
            avatarUri: avatarUri ?? session.avatarUri ?? null,
            dressPreference: session.dressPreference,
            onboarded: true,
          });
        } catch {
          // sync diferido
        }
      }
      navigation.reset({
        index: 0,
        routes: [{ name: "Home", params: { name } }],
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenShell
      title="Foto de perfil"
      subtitle="Opcional. Así te reconocemos en DOVANE."
      onBack={() =>
        navigation.reset({
          index: 0,
          routes: [{ name: "StylePhotos", params: { name, mode: "onboarding" } }],
        })
      }
      footer={
        <View style={styles.footer}>
          <PillButton
            label={busy ? "Guardando…" : uri ? "Continuar" : "Agregar foto"}
            disabled={busy}
            onPress={() => (uri ? goNext(uri) : pickPhoto())}
          />
          <Pressable
            disabled={busy}
            onPress={() => goNext(undefined)}
            style={({ pressed }) => [styles.skip, pressed && styles.pressed]}
          >
            <Text style={styles.skipText}>Saltar por ahora</Text>
          </Pressable>
        </View>
      }
    >
      <View style={styles.body}>
        <Pressable onPress={pickPhoto} style={styles.avatarBtn}>
          {uri ? (
            <Image source={{ uri }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarEmpty}>
              <Text style={styles.plus}>＋</Text>
              <Text style={styles.hint}>Elegir foto</Text>
            </View>
          )}
        </Pressable>
        {uri ? (
          <Pressable onPress={pickPhoto}>
            <Text style={styles.change}>Cambiar foto</Text>
          </Pressable>
        ) : null}
      </View>
    </ScreenShell>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    paddingHorizontal: 20,
  },
  avatarBtn: {
    width: 168,
    height: 168,
    borderRadius: 84,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  plus: {
    color: colors.label,
    fontSize: 34,
    lineHeight: 38,
  },
  hint: {
    ...type.callout,
  },
  change: {
    ...type.headline,
    color: colors.link,
  },
  footer: {
    gap: 12,
  },
  skip: {
    alignItems: "center",
    paddingVertical: 8,
  },
  skipText: {
    ...type.callout,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.7,
  },
}));
