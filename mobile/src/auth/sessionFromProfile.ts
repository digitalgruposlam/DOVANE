import { ApiProfile } from "./api";
import { DEFAULT_TOKENS, Session } from "./session";

/** Mapea respuesta de API → sesión local. */
export function sessionFromProfile(profile: ApiProfile, fallback?: Partial<Session>): Session {
  const hasMetrics =
    profile.heightCm != null &&
    profile.weightKg != null &&
    Boolean(profile.topSize) &&
    Boolean(profile.pantsSize) &&
    Boolean(profile.shoeSize);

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
    onboarded:
      typeof profile.onboarded === "boolean"
        ? profile.onboarded
        : hasMetrics || Boolean(fallback?.onboarded),
  };
}
