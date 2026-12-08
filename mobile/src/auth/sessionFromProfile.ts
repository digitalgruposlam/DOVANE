import { ApiProfile } from "./api";
import { isDressPreference } from "./dressPreference";
import { DEFAULT_TOKENS, Session } from "./session";

/** Mapea respuesta de API → sesión local. */
export function sessionFromProfile(profile: ApiProfile, fallback?: Partial<Session>): Session {
  const hasMetrics =
    profile.heightCm != null &&
    profile.weightKg != null &&
    Boolean(profile.topSize) &&
    Boolean(profile.pantsSize) &&
    Boolean(profile.shoeSize);
  const dressPreference = isDressPreference(profile.dressPreference)
    ? profile.dressPreference
    : fallback?.dressPreference;

  return {
    name: profile.name || fallback?.name || "Usuario",
    email: profile.email || fallback?.email,
    phone: profile.phone ?? fallback?.phone,
    birthDate: profile.birthDate || fallback?.birthDate,
    avatarUri: profile.avatarUri ?? fallback?.avatarUri,
    tokens:
      typeof profile.tokens === "number" && Number.isFinite(profile.tokens)
        ? profile.tokens
        : fallback?.tokens ?? DEFAULT_TOKENS,
    metrics: hasMetrics
      ? {
          heightCm: Number(profile.heightCm),
          weightKg: Number(profile.weightKg),
          topSize: String(profile.topSize),
          pantsSize: String(profile.pantsSize),
          shoeSize: String(profile.shoeSize),
        }
      : fallback?.metrics,
    dressPreference,
    onboarded:
      typeof profile.onboarded === "boolean"
        ? profile.onboarded
        : (hasMetrics && Boolean(dressPreference)) || Boolean(fallback?.onboarded),
  };
}
