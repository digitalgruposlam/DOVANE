/** Limpia títulos basura de feeds (traducción rota, códigos internos, etc.). */
export function sanitizeProductTitle(raw: string): string {
  let title = String(raw ?? "")
    .replace(/\s+/g, " ")
    .trim();

  title = title
    .replace(/ITEM[_ -]?TITLE[_ -]?GOOGLE[_ -]?CLOUD[_ -]?TRANSLATI\w*/gi, "")
    .replace(/GOOGLE[_ -]?CLOUD[_ -]?TRANSLATI\w*/gi, "")
    .replace(/\bTRANSLATI\w*\b/gi, "")
    .replace(/\bnull\b/gi, "")
    .replace(/\bundefined\b/gi, "")
    .replace(/[|_]{2,}/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  // Quita prefijos técnicos residuales.
  title = title.replace(/^[-–—|:.\s]+/, "").replace(/[-–—|:.\s]+$/, "").trim();

  if (!title || title.length < 3) return "";
  if (/^[A-Z0-9_]{8,}$/.test(title)) return "";
  return title.slice(0, 90);
}

/** Extrae un monto aproximado en MXN desde etiquetas tipo "$1,299.00" o "MXN 899". */
export function parsePriceMxn(priceLabel: string): number | null {
  const raw = String(priceLabel ?? "");
  if (!raw.trim()) return null;
  const match = raw.replace(/\s/g, " ").match(/(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)/);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

export type BudgetTier = "economico" | "medio" | "alto";

export function budgetCapMxn(tier?: BudgetTier | null): number | null {
  if (tier === "economico") return 1500;
  if (tier === "medio") return 4000;
  if (tier === "alto") return 12000;
  return null;
}

export function budgetLabel(tier?: BudgetTier | null): string | null {
  if (tier === "economico") return "Presupuesto económico (hasta ~$1,500 MXN)";
  if (tier === "medio") return "Presupuesto medio (hasta ~$4,000 MXN)";
  if (tier === "alto") return "Presupuesto alto (hasta ~$12,000 MXN)";
  return null;
}

export function maxBudgetLabel(maxBudgetMxn?: number | null): string | null {
  if (typeof maxBudgetMxn !== "number" || !Number.isFinite(maxBudgetMxn) || maxBudgetMxn <= 0) {
    return null;
  }
  return `Presupuesto máximo: $${Math.round(maxBudgetMxn).toLocaleString("es-MX")} MXN`;
}

export function normalizeBudgetTier(value: unknown): BudgetTier | undefined {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "economico" || raw === "medio" || raw === "alto") return raw;
  return undefined;
}

/** Traduce errores crudos de SerpAPI / Google a mensajes útiles en español. */
export function friendlyShoppingError(error: unknown, queryHint?: string): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const lower = raw.toLowerCase();
  const hint = queryHint?.trim()
    ? ` Prueba con términos más cortos como “${queryHint.trim().slice(0, 40)}”.`
    : " Prueba con términos más cortos (ej. “zapatos formales”).";

  if (
    lower.includes("hasn't returned any results") ||
    lower.includes("hasnt returned any results") ||
    lower.includes("no results") ||
    lower.includes("didn't find") ||
    lower.includes("no se encontraron")
  ) {
    return `No encontramos coincidencias exactas.${hint}`;
  }

  if (lower.includes("serpapi_api_key") || lower.includes("faltaserpapi")) {
    return "El buscador de tiendas no está configurado todavía. Intenta más tarde.";
  }

  if (lower.includes("serpapi") || lower.includes("429") || lower.includes("rate")) {
    return "El buscador de tiendas está saturado. Espera un momento e intenta de nuevo.";
  }

  // Nunca reenviar HTML/JSON crudo al cliente.
  if (raw.length > 160 || /[{<[]/.test(raw) || lower.includes("api_key")) {
    return `No pudimos completar la búsqueda ahora.${hint}`;
  }

  return raw || `No pudimos completar la búsqueda.${hint}`;
}
