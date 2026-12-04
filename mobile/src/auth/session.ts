import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "dovane.session";

export type UserMetrics = {
  heightCm: number;
  weightKg: number;
  topSize: string;
  pantsSize: string;
  shoeSize: string;
};

/** Tokens iniciales para IA / VANE (créditos de uso). */
export const DEFAULT_TOKENS = 100;

export type Session = {
  name: string;
  email?: string;
  phone?: string;
  birthDate?: string;
  avatarUri?: string;
  metrics?: UserMetrics;
  /** Créditos de IA disponibles. */
  tokens?: number;
  onboarded: boolean;
};

export async function readSession(): Promise<Session | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Session;
    if (!parsed?.name) return null;
    return {
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      birthDate: parsed.birthDate,
      avatarUri: parsed.avatarUri,
      metrics: parsed.metrics,
      tokens:
        typeof parsed.tokens === "number" && Number.isFinite(parsed.tokens)
          ? Math.max(0, Math.round(parsed.tokens))
          : DEFAULT_TOKENS,
      onboarded: Boolean(parsed.onboarded),
    };
  } catch {
    return null;
  }
}

export async function writeSession(session: Session) {
  await AsyncStorage.setItem(KEY, JSON.stringify(session));
}

export async function clearSession() {
  await AsyncStorage.removeItem(KEY);
}

export function formatBirthDate(iso?: string) {
  if (!iso) return "Sin fecha";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}
