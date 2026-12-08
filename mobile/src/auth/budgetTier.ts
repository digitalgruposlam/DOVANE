export type BudgetTier = "economico" | "medio" | "alto";

export const BUDGET_TIER_OPTIONS: {
  value: BudgetTier;
  title: string;
  subtitle: string;
}[] = [
  {
    value: "economico",
    title: "Económico",
    subtitle: "Hasta ~$1,500 MXN por prenda.",
  },
  {
    value: "medio",
    title: "Medio",
    subtitle: "Hasta ~$4,000 MXN por prenda.",
  },
  {
    value: "alto",
    title: "Alto",
    subtitle: "Hasta ~$12,000 MXN por prenda.",
  },
];

export function isBudgetTier(value: unknown): value is BudgetTier {
  return value === "economico" || value === "medio" || value === "alto";
}

export function budgetTierLabel(value?: BudgetTier | null) {
  if (value === "economico") return "Económico (hasta ~$1,500)";
  if (value === "medio") return "Medio (hasta ~$4,000)";
  if (value === "alto") return "Alto (hasta ~$12,000)";
  return null;
}
