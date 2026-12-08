import { useTheme } from "../theme/ThemeContext";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { reviewOutfitPhoto, uploadImage } from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { normalizeCapturedImage } from "../utils/normalizeImage";
import { PillButton, ScreenShell } from "../components/ScreenShell";
import { RootStackParamList } from "../navigation/types";
import {
  MAX_STYLE_PHOTOS,
  readStylePhotos,
  removeStylePhoto,
  upsertStylePhoto,
} from "../outfit/stylePhotos";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "StylePhotos">;

type PhotoStatus = "reviewing" | "accepted" | "rejected";

type StylePhoto = {
  id: string;
  uri: string;
  status: PhotoStatus;
  message: string;
};

export default function StylePhotosView({ navigation, route }: Props) {
  useTheme();
  const { session } = useAuth();
  const mode = route.params?.mode ?? "onboarding";
  const name = route.params?.name?.trim() || session?.name?.trim() || "";
  const fromSettings = mode === "settings";
  const [photos, setPhotos] = useState<StylePhoto[]>([]);
  const [loading, setLoading] = useState(true);

  const accepted = photos.filter((photo) => photo.status === "accepted").length;
  const reviewing = photos.some((photo) => photo.status === "reviewing");
  const canAdd = photos.filter((p) => p.status !== "rejected").length < MAX_STYLE_PHOTOS;
  const accountEmail = session?.email?.trim().toLowerCase() || "";

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setPhotos([]);
      setLoading(true);
      if (!accountEmail) {
        setLoading(false);
        return () => {
          alive = false;
        };
      }
      readStylePhotos()
        .then((saved) => {
          if (!alive) return;
          setPhotos(
            saved.map((item) => ({
              id: item.id,
              uri: item.uri,
              status: "accepted" as const,
              message: "Guardada",
            })),
          );
        })
        .catch(() => {
          if (alive) setPhotos([]);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
      return () => {
        alive = false;
      };
    }, [accountEmail]),
  );

  function goNext() {
    if (fromSettings) {
      navigation.goBack();
      return;
    }
    navigation.reset({
      index: 0,
      routes: [{ name: "ProfilePhoto", params: { name } }],
    });
  }

  async function persistAccepted(photo: { id: string; uri: string; mimeType?: string }) {
    let stableUri = photo.uri.startsWith("data:")
      ? photo.uri
      : `data:image/jpeg;base64,${await readUriAsBase64(photo.uri)}`;
    try {
      const base64 = stableUri.startsWith("data:")
        ? stableUri.slice(stableUri.indexOf(",") + 1)
        : await readUriAsBase64(photo.uri);
      const uploaded = await uploadImage({
        imageBase64: base64,
        mimeType: photo.mimeType || "image/jpeg",
        folder: "dovane/style",
      });
      stableUri = uploaded.url;
    } catch {
      // Fallback a data URI si Cloudinary no responde.
    }
    await upsertStylePhoto({
      id: photo.id,
      uri: stableUri,
      createdAt: new Date().toISOString(),
    });
    return stableUri;
  }

  async function addPhoto() {
    if (!canAdd || reviewing) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      exif: true,
    });
    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    const id = `style-${Date.now()}`;
    setPhotos((current) => [
      ...current,
      { id, uri: asset.uri, status: "reviewing", message: "Revisando…" },
    ]);

    try {
      const normalized = await normalizeCapturedImage({
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        exif: asset.exif as Record<string, unknown> | undefined,
      });
      const mimeType = normalized.mimeType;
      setPhotos((current) =>
        current.map((photo) => (photo.id === id ? { ...photo, uri: normalized.uri } : photo)),
      );
      const imageBase64 = normalized.base64 ?? (await readUriAsBase64(normalized.uri));
      const review = await reviewOutfitPhoto({ imageBase64, mimeType });
      if (!review.accepted) {
        setPhotos((current) =>
          current.map((photo) =>
            photo.id === id
              ? {
                  ...photo,
                  status: "rejected",
                  message: review.message || "Esta no. Tiene que ser un outfit.",
                }
              : photo,
          ),
        );
        return;
      }

      const stableUri = await persistAccepted({
        id,
        uri: normalized.base64 ? `data:${mimeType};base64,${normalized.base64}` : normalized.uri,
        mimeType,
      });

      setPhotos((current) =>
        current.map((photo) =>
          photo.id === id
            ? {
                ...photo,
                uri: stableUri,
                status: "accepted",
                message: "Guardada",
              }
            : photo,
        ),
      );
    } catch (cause) {
      setPhotos((current) =>
        current.map((photo) =>
          photo.id === id
            ? {
                ...photo,
                status: "rejected",
                message: cause instanceof Error ? cause.message : "No se pudo revisar.",
              }
            : photo,
        ),
      );
    }
  }

  async function onRemove(id: string) {
    setPhotos((current) => current.filter((item) => item.id !== id));
    await removeStylePhoto(id);
  }

  return (
    <ScreenShell
      title={fromSettings ? "Enseñar mi estilo" : "Tu estilo"}
      subtitle={
        fromSettings
          ? "Aquí están tus outfits guardados. Puedes quitar o agregar más. Mejor luz natural y cuerpo completo."
          : `Sube outfits que te gusten (hasta ${MAX_STYLE_PHOTOS}). Mejor sobre cama/gancho o cuerpo completo con buena luz; si una foto no sirve, te lo decimos.`
      }
      onBack={() => {
        if (fromSettings || navigation.canGoBack()) {
          navigation.goBack();
          return;
        }
        navigation.navigate("SignIn");
      }}
      footer={
        <View style={styles.footer}>
          <PillButton
            label={fromSettings ? "Listo" : "Listo"}
            disabled={(fromSettings ? reviewing : accepted < 1 || reviewing) || loading}
            onPress={goNext}
          />
          <Pressable onPress={goNext} style={styles.later}>
            <Text style={styles.laterText}>{fromSettings ? "Volver" : "Ahora no"}</Text>
          </Pressable>
        </View>
      }
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.label} />
            <Text style={styles.loadingText}>Cargando tus fotos…</Text>
          </View>
        ) : (
          <>
            <Text style={styles.count}>
              {accepted} de {MAX_STYLE_PHOTOS} outfits guardados
            </Text>
            <View style={styles.grid}>
              {photos.map((photo) => (
                <View key={photo.id} style={styles.tile}>
                  <Image source={{ uri: photo.uri }} style={styles.image} />
                  <Text
                    style={[
                      styles.caption,
                      photo.status === "accepted" && styles.captionOk,
                      photo.status === "rejected" && styles.captionBad,
                    ]}
                  >
                    {photo.message}
                  </Text>
                  <Pressable onPress={() => void onRemove(photo.id)} style={styles.remove}>
                    <Text style={styles.removeText}>Quitar</Text>
                  </Pressable>
                </View>
              ))}
              {canAdd ? (
                <Pressable
                  style={[styles.add, reviewing && styles.addDisabled]}
                  onPress={() => void addPhoto()}
                  disabled={reviewing}
                >
                  <Text style={styles.addPlus}>+</Text>
                  <Text style={styles.addLabel}>
                    {photos.length === 0 ? "Agregar foto" : "Agregar más"}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
    </ScreenShell>
  );
}

async function readUriAsBase64(uri: string) {
  const response = await fetch(uri);
  const blob = await response.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const value = String(reader.result ?? "");
      const comma = value.indexOf(",");
      resolve(comma >= 0 ? value.slice(comma + 1) : value);
    };
    reader.onerror = () => reject(new Error("No se pudo leer la foto."));
    reader.readAsDataURL(blob);
  });
}

const styles = liveStyles(() =>
  StyleSheet.create({
    scroll: {
      padding: 16,
      paddingTop: 16,
      gap: 12,
    },
    count: {
      ...type.footnote,
      fontWeight: "600",
      letterSpacing: 0.3,
      marginBottom: 2,
    },
    loading: {
      paddingVertical: 40,
      alignItems: "center",
      gap: 10,
    },
    loadingText: {
      ...type.callout,
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    tile: {
      width: "47%",
      backgroundColor: colors.surface,
      borderRadius: radius.group,
      borderCurve: "continuous",
      overflow: "hidden",
    },
    image: {
      width: "100%",
      aspectRatio: 0.8,
      backgroundColor: colors.surfaceRaised,
    },
    caption: {
      ...type.footnote,
      lineHeight: 18,
      paddingHorizontal: 12,
      paddingTop: 10,
    },
    captionOk: { color: colors.success },
    captionBad: { color: colors.danger },
    remove: {
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    removeText: {
      ...type.headline,
      color: colors.link,
      fontSize: 15,
    },
    add: {
      width: "47%",
      aspectRatio: 0.8,
      borderRadius: radius.group,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      borderStyle: "dashed",
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
    },
    addDisabled: {
      opacity: 0.5,
    },
    addPlus: {
      color: colors.label,
      fontSize: 34,
      fontWeight: "300",
    },
    addLabel: {
      ...type.headline,
      fontSize: 15,
      marginTop: 2,
    },
    footer: { gap: 4 },
    later: {
      alignItems: "center",
      paddingVertical: 10,
    },
    laterText: {
      ...type.headline,
      color: colors.link,
    },
  }),
);
