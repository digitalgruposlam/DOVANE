import { useTheme } from "../theme/ThemeContext";
import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  confirmEmailChange,
  getUserProfile,
  saveUserProfile,
  startEmailChange,
  updateProfile,
  uploadImage,
} from "../auth/api";
import { useAuth } from "../auth/AuthContext";
import {
  DRESS_PREFERENCE_OPTIONS,
  dressPreferenceLabel,
  type DressPreference,
} from "../auth/dressPreference";
import { formatBirthDate, Session, UserMetrics } from "../auth/session";
import { sessionFromProfile } from "../auth/sessionFromProfile";
import { EditFieldModal } from "../components/EditFieldModal";
import { HeightPickerModal } from "../components/HeightPickerModal";
import { WeightPickerModal } from "../components/WeightPickerModal";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { ScreenShell } from "../components/ScreenShell";
import { PencilIcon } from "../components/TabIcons";
import { RootStackParamList } from "../navigation/types";
import { colors, radius, type, liveStyles } from "../theme/ios";

type Props = NativeStackScreenProps<RootStackParamList, "Profile">;

type EditKey =
  | "name"
  | "email"
  | "phone"
  | "birthDate"
  | "heightCm"
  | "weightKg"
  | "topSize"
  | "pantsSize"
  | "shoeSize"
  | "dressPreference"
  | null;

type EmailStep = "email" | "password" | "code";

const TOP_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const PANT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const SHOE_SIZES = ["24", "25", "26", "27", "28", "29", "30", "31", "32"];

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
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function isoToMasked(iso?: string) {
  if (!iso) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return "";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export default function ProfileView({ navigation }: Props) {
  useTheme();
  const { session, setSession, signOut } = useAuth();
  const name = session?.name?.trim() || "Usuario";
  const metrics = session?.metrics;

  const [editKey, setEditKey] = useState<EditKey>(null);
  const [draft, setDraft] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [emailStep, setEmailStep] = useState<EmailStep>("email");
  const [pendingEmail, setPendingEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      const email = session?.email?.trim().toLowerCase();
      if (!email) return;
      getUserProfile(email)
        .then(async (profile) => {
          if (!alive || !session) return;
          const next = sessionFromProfile(profile, session);
          await setSession(next);
        })
        .catch(() => {
          // Si falla la red, dejamos la sesión local.
        });
      return () => {
        alive = false;
      };
    }, [session?.email]),
  );

  const modalTitle = useMemo(() => {
    switch (editKey) {
      case "name":
        return "Editar nombre";
      case "email":
        return emailStep === "email"
          ? "Cambiar correo"
          : emailStep === "password"
            ? "Confirma tu contraseña"
            : "Verifica el correo";
      case "phone":
        return "Editar teléfono";
      case "birthDate":
        return "Editar fecha de nacimiento";
      case "heightCm":
        return "Editar estatura";
      case "weightKg":
        return "Editar peso";
      case "topSize":
        return "Editar talla arriba";
      case "pantsSize":
        return "Editar talla pantalón";
      case "shoeSize":
        return "Editar talla tenis";
      case "dressPreference":
        return "Cómo te gusta vestir";
      default:
        return "";
    }
  }, [editKey, emailStep]);

  function openEdit(key: Exclude<EditKey, null>) {
    setError("");
    setBusy(false);
    setPassword("");
    setCode("");
    setEmailStep("email");
    setPendingEmail("");
    setEditKey(key);
    if (key === "name") setDraft(session?.name || "");
    else if (key === "email") setDraft(session?.email || "");
    else if (key === "phone") setDraft(session?.phone || "");
    else if (key === "birthDate") setDraft(isoToMasked(session?.birthDate));
    else if (key === "topSize") setDraft(metrics?.topSize || "");
    else if (key === "pantsSize") setDraft(metrics?.pantsSize || "");
    else if (key === "shoeSize") setDraft(metrics?.shoeSize || "");
    else if (key === "dressPreference") setDraft(session?.dressPreference || "");
  }

  function closeEdit() {
    if (busy) return;
    setEditKey(null);
    setError("");
  }

  async function syncProfile(partial: {
    name?: string;
    birthDate?: string;
    phone?: string | null;
    avatarUri?: string | null;
    heightCm?: number | null;
    weightKg?: number | null;
    topSize?: string | null;
    pantsSize?: string | null;
    shoeSize?: string | null;
    dressPreference?: DressPreference | null;
    onboarded?: boolean;
  }) {
    if (!session?.email) return;
    try {
      await saveUserProfile({ email: session.email, ...partial });
    } catch {
      // sync diferido
    }
  }

  async function patchSession(next: Partial<Session>) {
    if (!session) return;
    await setSession({ ...session, ...next });
  }

  async function changeAvatar() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1],
      base64: true,
    });
    if (result.canceled || !result.assets[0]) return;
    let avatarUri = result.assets[0].uri;
    if (result.assets[0].base64) {
      try {
        const uploaded = await uploadImage({
          imageBase64: result.assets[0].base64,
          mimeType: result.assets[0].mimeType ?? "image/jpeg",
          folder: "dovane/avatars",
        });
        avatarUri = uploaded.url;
      } catch {
        // URI local si Cloudinary falla
      }
    }
    await patchSession({ avatarUri });
    await syncProfile({ avatarUri });
  }

  async function saveMetricsPatch(patch: Partial<UserMetrics>) {
    const current: UserMetrics = metrics || {
      heightCm: 170,
      weightKg: 70,
      topSize: "M",
      pantsSize: "M",
      shoeSize: "27",
    };
    const next = { ...current, ...patch };
    await patchSession({ metrics: next });
    await syncProfile({
      heightCm: next.heightCm,
      weightKg: next.weightKg,
      topSize: next.topSize,
      pantsSize: next.pantsSize,
      shoeSize: next.shoeSize,
    });
  }

  async function handleSave() {
    if (!session || !editKey || busy) return;
    setError("");
    setBusy(true);
    try {
      if (editKey === "name") {
        const nextName = draft.trim();
        if (nextName.length < 2) {
          setError("Escribe un nombre válido.");
          return;
        }
        if (session.email) {
          const result = await updateProfile({ email: session.email, name: nextName });
          await patchSession({ name: result.name });
        } else {
          await patchSession({ name: nextName });
        }
        setEditKey(null);
        return;
      }

      if (editKey === "phone") {
        const nextPhone = draft.replace(/[^\d+\s()-]/g, "").trim();
        await patchSession({ phone: nextPhone || undefined });
        await syncProfile({ phone: nextPhone || null });
        setEditKey(null);
        return;
      }

      if (editKey === "birthDate") {
        const iso = toIsoDate(draft);
        if (!iso) {
          setError("Usa una fecha real (DD/MM/AAAA).");
          return;
        }
        if (session.email) {
          const result = await updateProfile({ email: session.email, birthDate: iso });
          await patchSession({ birthDate: result.birthDate });
        } else {
          await patchSession({ birthDate: iso });
        }
        setEditKey(null);
        return;
      }

      if (editKey === "topSize" || editKey === "pantsSize" || editKey === "shoeSize") {
        if (!draft) {
          setError("Elige una talla.");
          return;
        }
        await saveMetricsPatch({ [editKey]: draft } as Partial<UserMetrics>);
        setEditKey(null);
        return;
      }

      if (editKey === "dressPreference") {
        const next = draft as DressPreference;
        if (!DRESS_PREFERENCE_OPTIONS.some((item) => item.value === next)) {
          setError("Elige una opción.");
          return;
        }
        await patchSession({ dressPreference: next });
        await syncProfile({ dressPreference: next });
        setEditKey(null);
        return;
      }

      if (editKey === "email") {
        if (emailStep === "email") {
          const nextEmail = draft.trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
            setError("Ese correo no es válido.");
            return;
          }
          if (!session.email) {
            setError("Tu cuenta no tiene correo para verificar el cambio.");
            return;
          }
          if (nextEmail === session.email) {
            setError("Ese ya es tu correo.");
            return;
          }
          setPendingEmail(nextEmail);
          setEmailStep("password");
          return;
        }

        if (emailStep === "password") {
          if (!password || !session.email) {
            setError("Escribe tu contraseña.");
            return;
          }
          await startEmailChange({
            currentEmail: session.email,
            newEmail: pendingEmail,
            password,
          });
          setEmailStep("code");
          setCode("");
          return;
        }

        if (emailStep === "code") {
          if (code.trim().length !== 6) {
            setError("Escribe el código de 6 dígitos.");
            return;
          }
          const result = await confirmEmailChange({
            newEmail: pendingEmail,
            code: code.trim(),
          });
          await patchSession({
            email: result.email,
            name: result.name,
            birthDate: result.birthDate || session.birthDate,
          });
          setEditKey(null);
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    navigation.reset({
      index: 0,
      routes: [{ name: "Welcome" }],
    });
  }

  const chipOptions =
    editKey === "topSize"
      ? TOP_SIZES
      : editKey === "pantsSize"
        ? PANT_SIZES
        : editKey === "shoeSize"
          ? SHOE_SIZES
          : editKey === "dressPreference"
            ? DRESS_PREFERENCE_OPTIONS.map((item) => item.value)
            : null;

  function chipLabel(value: string) {
    if (editKey === "dressPreference") {
      return dressPreferenceLabel(value as DressPreference) || value;
    }
    return value;
  }

  const saveLabel =
    editKey === "email"
      ? emailStep === "email"
        ? "Continuar"
        : emailStep === "password"
          ? "Confirmar"
          : "Verificar"
      : "Guardar";

  const saveDisabled =
    editKey === "email"
      ? emailStep === "email"
        ? draft.trim().length < 5
        : emailStep === "password"
          ? password.length < 1
          : code.trim().length !== 6
      : false;

  return (
    <ScreenShell title="Perfil" onBack={() => navigation.goBack()}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.avatarWrap}>
            <ProfileAvatar uri={session?.avatarUri} name={name} size={88} />
            <Pressable
              accessibilityLabel="Cambiar foto de perfil"
              hitSlop={8}
              onPress={changeAvatar}
              style={({ pressed }) => [styles.avatarEdit, pressed && styles.pressed]}
            >
              <PencilIcon size={14} color={colors.label} />
            </Pressable>
          </View>
          <Text style={styles.heroName}>{name}</Text>
        </View>

        <View style={styles.card}>
          <Row label="Nombre" value={name} onEdit={() => openEdit("name")} />
          <Row
            label="Correo"
            value={session?.email || "Sin correo"}
            onEdit={() => openEdit("email")}
          />
          <Row
            label="Número de teléfono"
            value={session?.phone || "Sin agregar"}
            onEdit={() => openEdit("phone")}
          />
          <Row
            label="Fecha de nacimiento"
            value={formatBirthDate(session?.birthDate)}
            onEdit={() => openEdit("birthDate")}
            last
          />
        </View>

        <Text style={styles.section}>Estilo</Text>
        <View style={styles.card}>
          <Row
            label="Cómo te gusta vestir"
            value={dressPreferenceLabel(session?.dressPreference) || "Sin agregar"}
            onEdit={() => openEdit("dressPreference")}
            last
          />
        </View>

        <Text style={styles.section}>Métricas</Text>
        <View style={styles.card}>
          <Row
            label="Estatura"
            value={metrics ? `${Number(metrics.heightCm).toFixed(1)} cm` : "Sin agregar"}
            onEdit={() => openEdit("heightCm")}
          />
          <Row
            label="Peso"
            value={metrics ? `${Number(metrics.weightKg).toFixed(1)} kg` : "Sin agregar"}
            onEdit={() => openEdit("weightKg")}
          />
          <Row
            label="Arriba"
            value={metrics?.topSize || "Sin agregar"}
            onEdit={() => openEdit("topSize")}
          />
          <Row
            label="Pantalón"
            value={metrics?.pantsSize || "Sin agregar"}
            onEdit={() => openEdit("pantsSize")}
          />
          <Row
            label="Tenis"
            value={metrics?.shoeSize || "Sin agregar"}
            onEdit={() => openEdit("shoeSize")}
            last
          />
        </View>

        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          onPress={() => navigation.navigate("TermsPrivacy")}
        >
          <Text style={styles.secondaryText}>Términos y privacidad</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.signOutBtn, pressed && styles.pressed]}
          onPress={handleSignOut}
        >
          <Text style={styles.signOutText}>Cerrar sesión</Text>
        </Pressable>
      </ScrollView>

      <HeightPickerModal
        visible={editKey === "heightCm"}
        valueCm={metrics?.heightCm || 170}
        onClose={closeEdit}
        onSave={async (cm) => {
          await saveMetricsPatch({ heightCm: cm });
          setEditKey(null);
        }}
      />

      <WeightPickerModal
        visible={editKey === "weightKg"}
        valueKg={metrics?.weightKg || 70}
        onClose={closeEdit}
        onSave={async (kg) => {
          await saveMetricsPatch({ weightKg: kg });
          setEditKey(null);
        }}
      />

      <EditFieldModal
        visible={editKey != null && editKey !== "heightCm" && editKey !== "weightKg"}
        title={modalTitle}
        subtitle={
          editKey === "email" && emailStep === "password"
            ? "Para cambiar el correo confirma tu contraseña."
            : editKey === "email" && emailStep === "code"
              ? `Enviamos un código a ${pendingEmail}.`
              : undefined
        }
        error={error}
        busy={busy}
        saveLabel={saveLabel}
        saveDisabled={saveDisabled}
        onClose={closeEdit}
        onSave={handleSave}
      >
        {editKey === "email" && emailStep === "password" ? (
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Tu contraseña"
            placeholderTextColor={colors.tertiary}
            secureTextEntry
            style={styles.input}
            selectionColor={colors.label}
            autoFocus
          />
        ) : editKey === "email" && emailStep === "code" ? (
          <TextInput
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
            placeholder="Código de 6 dígitos"
            placeholderTextColor={colors.tertiary}
            keyboardType="number-pad"
            style={styles.input}
            selectionColor={colors.label}
            autoFocus
          />
        ) : chipOptions ? (
          <View style={styles.chips}>
            {chipOptions.map((option) => {
              const selected = draft === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => setDraft(option)}
                  style={[styles.chip, selected && styles.chipOn]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextOn]}>
                    {chipLabel(option)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <TextInput
            value={draft}
            onChangeText={(value) => {
              if (editKey === "birthDate") setDraft(maskDate(value));
              else if (editKey === "heightCm" || editKey === "weightKg") {
                setDraft(value.replace(/\D/g, "").slice(0, 3));
              } else if (editKey === "email") setDraft(value.trimStart());
              else setDraft(value);
            }}
            placeholder={
              editKey === "birthDate"
                ? "DD/MM/AAAA"
                : editKey === "phone"
                  ? "Tu número"
                  : editKey === "email"
                    ? "nuevo@correo.com"
                    : "Escribe aquí"
            }
            placeholderTextColor={colors.tertiary}
            keyboardType={
              editKey === "email"
                ? "email-address"
                : editKey === "phone" || editKey === "heightCm" || editKey === "weightKg"
                  ? "phone-pad"
                  : "default"
            }
            autoCapitalize={editKey === "email" ? "none" : "words"}
            style={styles.input}
            selectionColor={colors.label}
            autoFocus
          />
        )}
      </EditFieldModal>
    </ScreenShell>
  );
}

function Row({
  label,
  value,
  onEdit,
  last = false,
}: {
  label: string;
  value: string;
  onEdit: () => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <View style={styles.rowCopy}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
      <Pressable hitSlop={8} onPress={onEdit} style={styles.editBtn} accessibilityLabel={`Editar ${label}`}>
        <PencilIcon size={16} color={colors.secondary} />
      </Pressable>
    </View>
  );
}

const styles = liveStyles(() => StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 28,
    gap: 16,
  },
  hero: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  avatarWrap: {
    width: 88,
    height: 88,
  },
  avatarEdit: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
    borderWidth: 2,
    borderColor: colors.bg,
  },
  heroName: {
    ...type.title2,
    fontSize: 22,
  },
  section: {
    ...type.footnote,
    fontWeight: "600",
    letterSpacing: 1.1,
    color: colors.secondary,
    marginTop: 4,
  },
  card: {
    borderRadius: radius.group,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  rowCopy: {
    flex: 1,
    gap: 4,
  },
  rowLabel: {
    ...type.footnote,
    color: colors.secondary,
  },
  rowValue: {
    ...type.body,
    fontSize: 16,
  },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  },
  secondaryBtn: {
    height: 48,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: {
    ...type.headline,
    fontSize: 15,
  },
  signOutBtn: {
    height: 48,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(255,69,58,0.35)",
    backgroundColor: "rgba(255,69,58,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  signOutText: {
    ...type.headline,
    color: colors.danger,
    fontSize: 15,
  },
  pressed: {
    opacity: 0.7,
  },
  input: {
    ...type.body,
    minHeight: 52,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: colors.separator,
    backgroundColor: colors.bg,
    paddingHorizontal: 16,
    color: colors.label,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    minWidth: 52,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderCurve: "continuous",
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.separator,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: {
    backgroundColor: colors.label,
    borderColor: colors.label,
  },
  chipText: {
    ...type.headline,
    fontSize: 15,
    color: colors.label,
  },
  chipTextOn: {
    color: colors.bg,
  },
}));
