import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  changePassword,
  clearAccountData,
  confirmAccountDelete,
  startAccountDelete,
} from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import { passwordIsValid } from "../auth/passwordRules";
import { RootStackParamList } from "../navigation/types";
import { useTheme } from "../theme/ThemeContext";
import { colors, liveStyles, radius, type } from "../theme/ios";
import AsyncStorage from "@react-native-async-storage/async-storage";

type Props = NativeStackScreenProps<RootStackParamList, "Settings">;

type Panel = "none" | "password" | "clear" | "delete";

export default function SettingsView({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { session, signOut } = useAuth();
  const { mode, setMode } = useTheme();
  const [panel, setPanel] = useState<Panel>("none");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmNext, setConfirmNext] = useState("");
  const [deleteCode, setDeleteCode] = useState("");
  const [deleteStarted, setDeleteStarted] = useState(false);

  const email = session?.email?.trim() || "";
  const name = session?.name?.trim() || "Usuario";

  function resetForms() {
    setCurrentPassword("");
    setNextPassword("");
    setConfirmNext("");
    setDeleteCode("");
    setDeleteStarted(false);
    setError("");
    setMessage("");
  }

  function openPanel(next: Panel) {
    resetForms();
    setPanel(next);
  }

  async function clearLocalAppData() {
    const keys = [
      "dovane.userWardrobe",
      "dovane.visitedProducts",
      "dovane.savedOutfits",
      "dovane.planDays",
      "dovane.stylePhotos",
    ];
    await AsyncStorage.multiRemove(keys);
  }

  async function onChangePassword() {
    if (!email) {
      setError("Tu sesión no tiene correo. No se puede cambiar la contraseña aquí.");
      return;
    }
    if (!passwordIsValid(nextPassword)) {
      setError("La nueva contraseña no cumple los requisitos.");
      return;
    }
    if (nextPassword !== confirmNext) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await changePassword({
        email,
        currentPassword,
        newPassword: nextPassword,
      });
      setPanel("none");
      resetForms();
      setMessage("Contraseña actualizada.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cambiar.");
    } finally {
      setBusy(false);
    }
  }

  async function onClearData() {
    if (!email) {
      setError("Sesión sin correo.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await clearAccountData({ email, password: currentPassword });
      await clearLocalAppData();
      setPanel("none");
      resetForms();
      setMessage("Datos de armario, visitas y outfits locales borrados.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron borrar los datos.");
    } finally {
      setBusy(false);
    }
  }

  async function onStartDelete() {
    if (!email) {
      setError("Sesión sin correo.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await startAccountDelete({ email });
      setDeleteStarted(true);
      setMessage("Te enviamos un código al correo para confirmar el borrado.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo iniciar el borrado.");
    } finally {
      setBusy(false);
    }
  }

  async function onConfirmDelete() {
    if (!email) return;
    setBusy(true);
    setError("");
    try {
      await confirmAccountDelete({ email, code: deleteCode.trim() });
      await clearLocalAppData();
      await signOut();
      navigation.reset({ index: 0, routes: [{ name: "Welcome" }] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo eliminar la cuenta.");
    } finally {
      setBusy(false);
    }
  }

  function confirmClear() {
    const ask = "Esto borra armario, outfits guardados y visitas de esta app. ¿Seguir?";
    if (typeof window !== "undefined" && typeof window.confirm === "function") {
      if (window.confirm(ask)) void onClearData();
      return;
    }
    Alert.alert("Borrar datos", ask, [
      { text: "Cancelar", style: "cancel" },
      { text: "Borrar", style: "destructive", onPress: () => void onClearData() },
    ]);
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.topBar}>
        <Pressable hitSlop={10} onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.topTitle}>Configuración</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 28) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {message ? <Text style={styles.ok}>{message}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.section}>Apariencia</Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tema</Text>
          <Text style={styles.cardBody}>
            Oscuro usa fondo negro. Claro invierte: fondo blanco y texto negro en toda la app.
          </Text>
          <View style={styles.themeRow}>
            <Pressable
              onPress={() => setMode("dark")}
              style={[styles.themeChip, mode === "dark" && styles.themeChipOn]}
            >
              <Text style={[styles.themeChipText, mode === "dark" && styles.themeChipTextOn]}>
                Oscuro
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMode("light")}
              style={[styles.themeChip, mode === "light" && styles.themeChipOn]}
            >
              <Text style={[styles.themeChipText, mode === "light" && styles.themeChipTextOn]}>
                Claro
              </Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.section}>Estilo</Text>
        <Pressable
          onPress={() =>
            navigation.navigate("StylePhotos", {
              name,
              mode: "settings",
            })
          }
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>Enseñar mi estilo</Text>
            <Text style={styles.rowBody}>
              Sube más outfits que te gusten para que DOVANE aprenda cómo te vistes.
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate("Closet")}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>Actualizar armario</Text>
            <Text style={styles.rowBody}>Agrega, marca sucia o quita prendas.</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate("Profile")}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>Perfil y medidas</Text>
            <Text style={styles.rowBody}>Nombre, tallas, estatura y peso.</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <Text style={styles.section}>Cuenta</Text>
        <Pressable
          onPress={() => openPanel(panel === "password" ? "none" : "password")}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>Cambiar contraseña</Text>
            <Text style={styles.rowBody}>Actualiza tu acceso con correo.</Text>
          </View>
          <Text style={styles.chevron}>{panel === "password" ? "˄" : "›"}</Text>
        </Pressable>
        {panel === "password" ? (
          <View style={styles.form}>
            <TextInput
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="Contraseña actual"
              placeholderTextColor={colors.tertiary}
              secureTextEntry
              style={styles.input}
            />
            <TextInput
              value={nextPassword}
              onChangeText={setNextPassword}
              placeholder="Nueva contraseña"
              placeholderTextColor={colors.tertiary}
              secureTextEntry
              style={styles.input}
            />
            <TextInput
              value={confirmNext}
              onChangeText={setConfirmNext}
              placeholder="Confirmar nueva"
              placeholderTextColor={colors.tertiary}
              secureTextEntry
              style={styles.input}
            />
            <Pressable
              disabled={busy}
              onPress={() => void onChangePassword()}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.primaryText}>{busy ? "Guardando…" : "Guardar contraseña"}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={() => openPanel(panel === "clear" ? "none" : "clear")}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>Borrar mis datos</Text>
            <Text style={styles.rowBody}>Armario, outfits y visitas de esta app.</Text>
          </View>
          <Text style={styles.chevron}>{panel === "clear" ? "˄" : "›"}</Text>
        </Pressable>
        {panel === "clear" ? (
          <View style={styles.form}>
            <TextInput
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="Confirma con tu contraseña"
              placeholderTextColor={colors.tertiary}
              secureTextEntry
              style={styles.input}
            />
            <Pressable
              disabled={busy}
              onPress={confirmClear}
              style={({ pressed }) => [styles.dangerBtn, pressed && styles.pressed]}
            >
              <Text style={styles.dangerText}>{busy ? "Borrando…" : "Borrar datos"}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={() => openPanel(panel === "delete" ? "none" : "delete")}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.rowCopy}>
            <Text style={[styles.rowTitle, styles.dangerLabel]}>Eliminar cuenta</Text>
            <Text style={styles.rowBody}>Borra la cuenta por completo. No se puede deshacer.</Text>
          </View>
          <Text style={styles.chevron}>{panel === "delete" ? "˄" : "›"}</Text>
        </Pressable>
        {panel === "delete" ? (
          <View style={styles.form}>
            {!deleteStarted ? (
              <Pressable
                disabled={busy}
                onPress={() => void onStartDelete()}
                style={({ pressed }) => [styles.dangerBtn, pressed && styles.pressed]}
              >
                <Text style={styles.dangerText}>
                  {busy ? "Enviando…" : "Enviar código al correo"}
                </Text>
              </Pressable>
            ) : (
              <>
                <TextInput
                  value={deleteCode}
                  onChangeText={setDeleteCode}
                  placeholder="Código de verificación"
                  placeholderTextColor={colors.tertiary}
                  keyboardType="number-pad"
                  style={styles.input}
                />
                <Pressable
                  disabled={busy || deleteCode.trim().length < 4}
                  onPress={() => void onConfirmDelete()}
                  style={({ pressed }) => [styles.dangerBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.dangerText}>
                    {busy ? "Eliminando…" : "Confirmar eliminación"}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        ) : null}

        <Text style={styles.section}>Legal</Text>
        <Pressable
          onPress={() => navigation.navigate("TermsPrivacy")}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.rowCopy}>
            <Text style={styles.rowTitle}>Términos y privacidad</Text>
            <Text style={styles.rowBody}>Condiciones de uso y tratamiento de datos.</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <Text style={styles.footerNote}>DOVANE · Grupo SLAM</Text>
      </ScrollView>
    </View>
  );
}

const styles = liveStyles(() =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      maxWidth: 430,
      width: "100%",
      alignSelf: "center",
    },
    topBar: {
      height: 48,
      paddingHorizontal: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    backBtn: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    backChevron: {
      color: colors.label,
      fontSize: 34,
      lineHeight: 34,
      marginTop: -2,
    },
    topTitle: {
      ...type.headline,
    },
    scroll: {
      paddingHorizontal: 20,
      paddingTop: 8,
      gap: 10,
    },
    section: {
      ...type.footnote,
      fontWeight: "700",
      letterSpacing: 1,
      marginTop: 14,
      marginBottom: 2,
      color: colors.secondary,
    },
    card: {
      borderRadius: radius.group,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surface,
      padding: 14,
      gap: 8,
    },
    cardTitle: {
      ...type.headline,
    },
    cardBody: {
      ...type.callout,
    },
    themeRow: {
      flexDirection: "row",
      gap: 8,
      marginTop: 4,
    },
    themeChip: {
      flex: 1,
      height: 44,
      borderRadius: radius.control,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surfaceRaised,
    },
    themeChipOn: {
      backgroundColor: colors.label,
      borderColor: colors.label,
    },
    themeChipText: {
      ...type.headline,
      color: colors.secondary,
    },
    themeChipTextOn: {
      color: colors.bg,
    },
    row: {
      borderRadius: radius.group,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surface,
      paddingHorizontal: 14,
      paddingVertical: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    rowCopy: {
      flex: 1,
      gap: 3,
    },
    rowTitle: {
      ...type.headline,
    },
    rowBody: {
      ...type.footnote,
    },
    chevron: {
      color: colors.tertiary,
      fontSize: 22,
      fontWeight: "300",
    },
    form: {
      gap: 8,
      marginTop: -2,
      marginBottom: 4,
    },
    input: {
      height: 46,
      borderRadius: radius.control,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: colors.separator,
      backgroundColor: colors.surface,
      color: colors.label,
      paddingHorizontal: 12,
      ...type.body,
    },
    primaryBtn: {
      height: 48,
      borderRadius: radius.control,
      borderCurve: "continuous",
      backgroundColor: colors.label,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryText: {
      ...type.headline,
      color: colors.bg,
    },
    dangerBtn: {
      height: 48,
      borderRadius: radius.control,
      borderCurve: "continuous",
      borderWidth: 1,
      borderColor: "rgba(255,69,58,0.45)",
      backgroundColor: "rgba(255,69,58,0.1)",
      alignItems: "center",
      justifyContent: "center",
    },
    dangerText: {
      ...type.headline,
      color: colors.danger,
    },
    dangerLabel: {
      color: colors.danger,
    },
    ok: {
      ...type.callout,
      color: colors.success,
    },
    error: {
      ...type.callout,
      color: colors.danger,
    },
    footerNote: {
      ...type.caption,
      textAlign: "center",
      marginTop: 18,
    },
    pressed: {
      opacity: 0.85,
    },
  }),
);
