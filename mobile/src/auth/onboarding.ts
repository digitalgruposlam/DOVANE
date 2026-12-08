import { Session } from "./session";

/** Siguiente pantalla del onboarding según lo que falte. */
export function nextOnboardingRoute(session: Session): "BodyMetrics" | "DressPreference" | "StylePhotos" {
  if (!session.metrics) return "BodyMetrics";
  if (!session.dressPreference) return "DressPreference";
  return "StylePhotos";
}
