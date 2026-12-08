/** Cómo le gusta vestirse (no es género). */
export type DressPreference = "mujer" | "hombre" | "indistinto";

export const DRESS_PREFERENCE_OPTIONS: {
  value: DressPreference;
  title: string;
  subtitle: string;
}[] = [
  {
    value: "mujer",
    title: "Como mujer",
    subtitle: "Looks y prendas con enfoque femenino.",
  },
  {
    value: "hombre",
    title: "Como hombre",
    subtitle: "Looks y prendas con enfoque masculino.",
  },
  {
    value: "indistinto",
    title: "No importa",
    subtitle: "VANE mezcla sin limitar por estilo de vestir.",
  },
];

export function isDressPreference(value: unknown): value is DressPreference {
  return value === "mujer" || value === "hombre" || value === "indistinto";
}

export function dressPreferenceLabel(value?: DressPreference | null) {
  if (value === "mujer") return "Como mujer";
  if (value === "hombre") return "Como hombre";
  if (value === "indistinto") return "No importa";
  return null;
}
