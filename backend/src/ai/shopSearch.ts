import {
  friendlyShoppingError,
  maxBudgetLabel,
  parsePriceMxn,
  sanitizeProductTitle,
} from "../shop/productSanitize.js";
import {
  boostColorQuery,
  detectGarmentFamily,
  ensureColorInQuery,
  enforceQueryGarment,
  normalizeShopQueryText,
  sanitizeStoreName,
  scoreProductRelevance,
  titleMatchesRequestedColor,
  type DressBias,
} from "../shop/productRelevance.js";
import { fetchGoogleShopping } from "../shop/serpapiShopping.js";
import { scanShopLook } from "./shopLookScan.js";
import { completeJsonText } from "./textProviders.js";

export type OutfitSlotRole = "arriba" | "abajo" | "calzado" | "extra";

export type ShopProduct = {
  id: string;
  name: string;
  priceLabel: string;
  store: string;
  imageUri: string;
  productUrl: string;
  match: "exact" | "similar";
  slot?: OutfitSlotRole;
  slotLabel?: string;
};

export type ShopSearchResult = {
  reply: string;
  products: ShopProduct[];
  outfitSlots?: { role: OutfitSlotRole; label: string }[];
};

export type ShopProfile = {
  name?: string;
  heightCm?: number;
  weightKg?: number;
  topSize?: string;
  pantsSize?: string;
  shoeSize?: string;
  dressPreference?: "mujer" | "hombre" | "indistinto";
};

export type ShopFilters = {
  maxBudgetMxn?: number | null;
  sort?: "relevance" | "price_asc" | "price_desc";
  condition?: "any" | "new";
  useMySizes?: boolean;
};

type QueryPlan = {
  reply: string;
  primaryQuery: string;
  similarQuery: string;
};

type OutfitSlotPlan = {
  role: OutfitSlotRole;
  label: string;
  query: string;
};

type OutfitPlan = {
  reply: string;
  slots: OutfitSlotPlan[];
};

const PLAN_PROMPT = `Eres VANE, stylist de compras de DOVANE. Responde SOLO JSON.
Vas a armar consultas de Google Shopping (ropa real en México).

REGLA CRÍTICA — tipo de prenda:
- NUNCA cambies la prenda pedida. Si dice chamarra/chaqueta, primaryQuery DEBE incluir chamarra o chaqueta (NO camisa, NO playera).
- Corrige typos obvios: "camarra" → "chamarra".
- "similarQuery" debe ser la MISMA categoría de prenda con variación de estilo/color, no otra prenda.

Pedido del usuario:
- Frases conversacionales → keywords cortas de catálogo.
- Quita muletillas: ocupo, necesito, quiero, me urge, porfa, etc.
- NO metas "talla M/L" ni "nuevo" en la query de Google (eso ensucia resultados).

Respeta preferencia de vestir (mujer/hombre/indistinto) y presupuesto máximo si vienen.

Devuelve exactamente:
{"reply":"1-2 frases en español honestas sobre lo buscado","primaryQuery":"3-7 palabras","similarQuery":"alternativa MISMA prenda"}`;

const OUTFIT_PROMPT = `Eres VANE, stylist de compras de DOVANE. Responde SOLO JSON.
Arma un OUTFIT COMPLETO comprable en Google Shopping (México).

El usuario puede:
- No dar contexto → inventa un look coherente según estilo/visitas/preferencia.
- Dar contexto (boda, oficina, frío, cita…) → respeta la ocasión.

Devuelve exactamente:
{"reply":"1-2 frases en español sobre el look","slots":[{"role":"arriba|abajo|calzado|extra","label":"título corto UI","query":"3-7 keywords shopping"}]}

Reglas:
- Incluye SIEMPRE arriba, abajo y calzado.
- "extra" es opcional (chamarra, blazer, accesorio) solo si aporta.
- Máximo 4 slots. Queries en español, concretas, sin tallas ni "nuevo".
- Las piezas deben combinar entre sí (misma vibra/ocasión).
- Respeta preferencia mujer/hombre/indistinto y presupuesto si vienen.
- Nunca mezcles categorías: "arriba" no puede ser pantalón ni tenis.`;

function parsePlan(text: string, fallbackPrimary: string): QueryPlan {
  let parsed: Partial<QueryPlan> = {};
  try {
    parsed = JSON.parse(text) as Partial<QueryPlan>;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]) as Partial<QueryPlan>;
      } catch {
        parsed = {};
      }
    }
  }

  const primaryQuery =
    typeof parsed.primaryQuery === "string" && parsed.primaryQuery.trim()
      ? parsed.primaryQuery.trim().slice(0, 90)
      : fallbackPrimary;
  const similarQuery =
    typeof parsed.similarQuery === "string" && parsed.similarQuery.trim()
      ? parsed.similarQuery.trim().slice(0, 90)
      : `${primaryQuery} casual`;

  return {
    reply:
      typeof parsed.reply === "string" && parsed.reply.trim()
        ? parsed.reply.trim().slice(0, 280)
        : "Estas son prendas reales encontradas en tiendas.",
    primaryQuery,
    similarQuery,
  };
}

function normalizeSlotRole(value: unknown): OutfitSlotRole | null {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "arriba" || raw === "abajo" || raw === "calzado" || raw === "extra") return raw;
  return null;
}

function parseOutfitPlan(text: string, bias: string): OutfitPlan {
  let parsed: { reply?: string; slots?: unknown } = {};
  try {
    parsed = JSON.parse(text) as { reply?: string; slots?: unknown };
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]) as { reply?: string; slots?: unknown };
      } catch {
        parsed = {};
      }
    }
  }

  const slots: OutfitSlotPlan[] = [];
  const rawSlots = Array.isArray(parsed.slots) ? parsed.slots : [];
  for (const item of rawSlots) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const role = normalizeSlotRole(row.role);
    const query = typeof row.query === "string" ? row.query.trim().slice(0, 90) : "";
    const label = typeof row.label === "string" ? row.label.trim().slice(0, 40) : "";
    if (!role || !query) continue;
    if (slots.some((s) => s.role === role)) continue;
    slots.push({
      role,
      label: label || defaultSlotLabel(role),
      query: bias ? `${query} ${bias}`.replace(/\s+/g, " ").trim() : query,
    });
    if (slots.length >= 4) break;
  }

  if (!slots.some((s) => s.role === "arriba")) {
    slots.unshift({
      role: "arriba",
      label: "Arriba",
      query: `camisa casual ${bias}`.trim(),
    });
  }
  if (!slots.some((s) => s.role === "abajo")) {
    slots.push({
      role: "abajo",
      label: "Abajo",
      query: `pantalon casual ${bias}`.trim(),
    });
  }
  if (!slots.some((s) => s.role === "calzado")) {
    slots.push({
      role: "calzado",
      label: "Calzado",
      query: `tenis casual ${bias}`.trim(),
    });
  }

  const order: OutfitSlotRole[] = ["arriba", "abajo", "calzado", "extra"];
  slots.sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));

  return {
    reply:
      typeof parsed.reply === "string" && parsed.reply.trim()
        ? parsed.reply.trim().slice(0, 280)
        : "Armé un outfit completo con prendas reales en tiendas.",
    slots: slots.slice(0, 4),
  };
}

function defaultSlotLabel(role: OutfitSlotRole) {
  if (role === "arriba") return "Arriba";
  if (role === "abajo") return "Abajo";
  if (role === "calzado") return "Calzado";
  return "Extra";
}

/** Heurística local si la IA no responde: frase → keywords. */
export function cleanSearchQueryHeuristic(input: string): string {
  const stop = new Set([
    "ocupo",
    "necesito",
    "quiero",
    "busco",
    "me",
    "urge",
    "porfa",
    "por",
    "favor",
    "una",
    "un",
    "unos",
    "unas",
    "para",
    "de",
    "la",
    "el",
    "los",
    "las",
    "con",
    "que",
    "y",
    "o",
    "mi",
    "mis",
    "algo",
    "como",
    "nuevo",
    "nueva",
    "talla",
  ]);
  const tokens = normalizeShopQueryText(input)
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !stop.has(t));
  return tokens.slice(0, 6).join(" ") || input.trim().slice(0, 60);
}

function dressBias(profile?: ShopProfile): DressBias {
  if (profile?.dressPreference === "mujer") return "mujer";
  if (profile?.dressPreference === "hombre") return "hombre";
  return "";
}

function normalizeFilters(raw?: ShopFilters): Required<ShopFilters> {
  const max =
    typeof raw?.maxBudgetMxn === "number" && Number.isFinite(raw.maxBudgetMxn) && raw.maxBudgetMxn > 0
      ? Math.min(Math.round(raw.maxBudgetMxn), 999999)
      : null;
  const sort =
    raw?.sort === "price_asc" || raw?.sort === "price_desc" || raw?.sort === "relevance"
      ? raw.sort
      : "relevance";
  const condition = raw?.condition === "new" ? "new" : "any";
  const useMySizes = raw?.useMySizes !== false;
  return { maxBudgetMxn: max, sort, condition, useMySizes };
}

function profileContextLines(input: {
  profile?: ShopProfile;
  filters: Required<ShopFilters>;
}) {
  const dressLine =
    input.profile?.dressPreference === "mujer"
      ? "Preferencia de vestir: como mujer (catálogo/estética femenina; no es género)."
      : input.profile?.dressPreference === "hombre"
        ? "Preferencia de vestir: como hombre (catálogo/estética masculina; no es género)."
        : input.profile?.dressPreference === "indistinto"
          ? "Preferencia de vestir: indistinto."
          : null;

  return [
    input.profile?.name ? `Nombre: ${input.profile.name}` : null,
    dressLine,
    maxBudgetLabel(input.filters.maxBudgetMxn),
    input.filters.condition === "new" ? "Condición preferida: nuevo (no la metas en la query)." : null,
    input.filters.useMySizes && input.profile?.topSize
      ? `Talla arriba del usuario: ${input.profile.topSize} (no la metas en la query de Google).`
      : null,
    input.filters.useMySizes && input.profile?.pantsSize
      ? `Talla abajo: ${input.profile.pantsSize}`
      : null,
    input.filters.useMySizes && input.profile?.shoeSize
      ? `Calzado: ${input.profile.shoeSize}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");
}

function slotBudgetCaps(
  maxBudgetMxn: number | null,
  slots: OutfitSlotPlan[],
): Record<OutfitSlotRole, number | null> {
  const empty = {
    arriba: null,
    abajo: null,
    calzado: null,
    extra: null,
  } as Record<OutfitSlotRole, number | null>;
  if (maxBudgetMxn == null || maxBudgetMxn <= 0) return empty;

  const hasExtra = slots.some((s) => s.role === "extra");
  const weights: Record<OutfitSlotRole, number> = hasExtra
    ? { arriba: 0.3, abajo: 0.3, calzado: 0.25, extra: 0.15 }
    : { arriba: 0.35, abajo: 0.35, calzado: 0.3, extra: 0 };
  const out = { ...empty };
  for (const slot of slots) {
    out[slot.role] = Math.max(150, Math.round(maxBudgetMxn * weights[slot.role]));
  }
  return out;
}

async function planQueries(input: {
  mode: "recommend" | "search";
  query?: string;
  profile?: ShopProfile;
  filters: Required<ShopFilters>;
  visited?: { name: string; priceLabel?: string }[];
}): Promise<QueryPlan> {
  const bias = dressBias(input.profile);
  const cleanedUserQuery = input.query ? cleanSearchQueryHeuristic(input.query) : "";
  const fallbackPrimary = (
    input.mode === "search"
      ? `${cleanedUserQuery || "ropa"} ${bias}`
      : input.visited?.[0]?.name
        ? `${cleanSearchQueryHeuristic(input.visited[0].name)} ${bias}`
        : `outfit casual ${bias || "minimalista"}`
  )
    .replace(/\s+/g, " ")
    .trim();

  const profileLines = profileContextLines(input);
  const visitedLines =
    input.visited && input.visited.length
      ? input.visited
          .map((item) => `- ${item.name}${item.priceLabel ? ` (${item.priceLabel})` : ""}`)
          .join("\n")
      : "Sin visitas aún.";

  const prompt = `${PLAN_PROMPT}

MODO: ${input.mode}
PEDIDO ORIGINAL: ${input.mode === "search" ? input.query?.trim() || "(vacío)" : "Recomienda según estilo y visitas"}
PEDIDO LIMPIO SUGERIDO: ${cleanedUserQuery || "(n/a)"}

CONTEXTO:
${profileLines || "Sin métricas."}

VISITAS:
${visitedLines}`;

  try {
    const text = await completeJsonText(prompt);
    const plan = parsePlan(text, fallbackPrimary);
    const anchor = input.query?.trim() || cleanedUserQuery || fallbackPrimary;
    return {
      ...plan,
      primaryQuery: enforceQueryGarment(anchor, plan.primaryQuery),
      similarQuery: enforceQueryGarment(anchor, plan.similarQuery),
    };
  } catch {
    return {
      reply: "Busqué prendas reales en tiendas según lo que pediste.",
      primaryQuery: fallbackPrimary,
      similarQuery: `${fallbackPrimary} casual`.trim(),
    };
  }
}

async function planOutfit(input: {
  query?: string;
  profile?: ShopProfile;
  filters: Required<ShopFilters>;
  visited?: { name: string; priceLabel?: string }[];
}): Promise<OutfitPlan> {
  const bias = dressBias(input.profile);
  const profileLines = profileContextLines(input);
  const visitedLines =
    input.visited && input.visited.length
      ? input.visited
          .map((item) => `- ${item.name}${item.priceLabel ? ` (${item.priceLabel})` : ""}`)
          .join("\n")
      : "Sin visitas aún.";
  const occasion = input.query?.trim()
    ? input.query.trim()
    : "Sin ocasión específica: arma el mejor look según estilo y visitas.";

  const prompt = `${OUTFIT_PROMPT}

OCASIÓN / PEDIDO:
${occasion}

CONTEXTO:
${profileLines || "Sin métricas."}

VISITAS:
${visitedLines}`;

  try {
    const text = await completeJsonText(prompt);
    return parseOutfitPlan(text, bias);
  } catch {
    return parseOutfitPlan("{}", bias);
  }
}

function dedupeProducts(products: ShopProduct[]) {
  const seen = new Set<string>();
  const out: ShopProduct[] = [];
  for (const product of products) {
    const key = `${product.productUrl}|${product.name}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(product);
  }
  return out;
}

function sanitizeProducts(products: ShopProduct[]): ShopProduct[] {
  const out: ShopProduct[] = [];
  for (const product of products) {
    const name = sanitizeProductTitle(product.name);
    if (!name) continue;
    out.push({
      ...product,
      name,
      store: sanitizeStoreName(product.store),
    });
  }
  return out;
}

function filterByMaxBudget(products: ShopProduct[], maxBudgetMxn?: number | null): ShopProduct[] {
  if (typeof maxBudgetMxn !== "number" || !Number.isFinite(maxBudgetMxn) || maxBudgetMxn <= 0) {
    return products;
  }
  const within = products.filter((item) => {
    const price = parsePriceMxn(item.priceLabel);
    if (price == null) return true;
    return price <= maxBudgetMxn;
  });
  return within.length ? within : products;
}

function filterByRelevance(
  products: ShopProduct[],
  query: string,
  bias: DressBias = "",
  requireColorInTitle = true,
): ShopProduct[] {
  const scored = products
    .map((item) => {
      const hit = scoreProductRelevance(query, item.name, bias, { requireColorInTitle });
      return { item, ...hit };
    })
    .filter((row) => row.keep)
    .sort((a, b) => b.score - a.score || (a.item.match === "exact" ? -1 : 1));

  return scored.map((row) => row.item);
}

function sortProducts(
  products: ShopProduct[],
  sort: "relevance" | "price_asc" | "price_desc",
): ShopProduct[] {
  if (sort === "relevance") return products;
  const scored = products.map((item, index) => ({
    item,
    index,
    price: parsePriceMxn(item.priceLabel),
  }));
  scored.sort((a, b) => {
    if (a.price == null && b.price == null) return a.index - b.index;
    if (a.price == null) return 1;
    if (b.price == null) return -1;
    if (sort === "price_asc") return a.price - b.price || a.index - b.index;
    return b.price - a.price || a.index - b.index;
  });
  return scored.map((row) => row.item);
}

async function fetchSlotProducts(input: {
  slot: OutfitSlotPlan;
  budgetCap: number | null;
  sort: Required<ShopFilters>["sort"];
  dressBias?: DressBias;
}): Promise<ShopProduct[]> {
  const bias = input.dressBias ?? "";
  const genderedQuery =
    bias === "hombre"
      ? `${input.slot.query} hombre`.replace(/\s+/g, " ").trim()
      : bias === "mujer"
        ? `${input.slot.query} mujer`.replace(/\s+/g, " ").trim()
        : input.slot.query;
  const queries = Array.from(
    new Set(
      [genderedQuery, boostColorQuery(genderedQuery), input.slot.query.trim()]
        .map((q) => q.trim())
        .filter((q) => q.length > 2),
    ),
  );

  const slotFamily = detectGarmentFamily(input.slot.query);
  // Bolsas: prioriza color + tipo en SerpAPI.
  const bagQueries =
    slotFamily === "bolsa"
      ? [
          boostColorQuery(genderedQuery),
          `${boostColorQuery(genderedQuery)} bolso`.replace(/\s+/g, " ").trim(),
          genderedQuery,
          input.slot.query.trim(),
        ]
      : [];
  const searchQueries = Array.from(
    new Set(
      [...bagQueries, ...queries]
        .map((q) => q.trim())
        .filter((q) => q.length > 2),
    ),
  );

  let best: ShopProduct[] = [];
  for (const query of searchQueries) {
    const raw = await fetchGoogleShopping({
      query,
      match: "exact",
      limit: 12,
    });
    const cleaned = sanitizeProducts(raw).map((item) => ({
      ...item,
      slot: input.slot.role,
      slotLabel: input.slot.label,
      match: "exact" as const,
    }));
    // Familia + color en el título. Si no hay del color pedido, el slot queda vacío.
    const relevant = filterByRelevance(cleaned, input.slot.query, bias, true).filter((item) =>
      titleMatchesRequestedColor(input.slot.query, item.name),
    );
    if (relevant.length > best.length) {
      best = relevant;
    }
    if (best.length >= 3) break;
  }

  if (!best.length) return [];
  const capped = filterByMaxBudget(best, input.budgetCap);
  return sortProducts(capped, input.sort).slice(0, 3);
}

async function searchOutfitProducts(input: {
  query?: string;
  profile?: ShopProfile;
  filters: Required<ShopFilters>;
  visited?: { name: string; priceLabel?: string }[];
}): Promise<ShopSearchResult> {
  const plan = await planOutfit(input);
  const caps = slotBudgetCaps(input.filters.maxBudgetMxn, plan.slots);
  const bias = dressBias(input.profile);
  const shortHint = plan.slots[0]?.query.split(/\s+/).slice(0, 3).join(" ") || "outfit";

  let slotResults: ShopProduct[][] = [];
  try {
    slotResults = await Promise.all(
      plan.slots.map((slot) =>
        fetchSlotProducts({
          slot,
          budgetCap: caps[slot.role],
          sort: input.filters.sort,
          dressBias: bias,
        }),
      ),
    );
  } catch (error) {
    throw new Error(friendlyShoppingError(error, shortHint));
  }

  const products = dedupeProducts(slotResults.flat());
  if (!products.length) {
    throw new Error(
      friendlyShoppingError("Google hasn't returned any results for this query", shortHint),
    );
  }

  return {
    reply: plan.reply,
    products,
    outfitSlots: plan.slots.map((slot) => ({ role: slot.role, label: slot.label })),
  };
}

/** Foto (1 prenda o look Pinterest) → análisis vision + shopping por pieza. */
export async function searchShopByImage(input: {
  imageBase64: string;
  mimeType: string;
  profile?: ShopProfile;
  filters?: ShopFilters;
}): Promise<ShopSearchResult> {
  const filters = normalizeFilters(input.filters);
  const scan = await scanShopLook(input.imageBase64, input.mimeType);

  if (!scan.accepted || !scan.garments.length) {
    throw new Error(scan.message || "No pude leer prendas en esa foto.");
  }
  if (!scan.lightOk) {
    throw new Error(scan.message || "La foto no tiene suficiente luz.");
  }

  const bias = dressBias(input.profile);
  const usedLabels = new Set<string>();
  const slots: OutfitSlotPlan[] = scan.garments.map((item) => {
    const withColor = ensureColorInQuery(item.query, item.colorPrimary);
    // Evita fusionar gorra + bolso (u otras piezas) en la misma sección UI.
    let label = (item.label || item.name || item.role).trim() || item.role;
    const base = label;
    let n = 2;
    while (usedLabels.has(label.toLowerCase())) {
      label = `${base} ${n}`;
      n += 1;
    }
    usedLabels.add(label.toLowerCase());
    return {
      role: item.role,
      label,
      query: withColor.replace(/\s+/g, " ").trim(),
    };
  });

  const perPieceCap =
    filters.maxBudgetMxn != null
      ? Math.max(200, Math.round(filters.maxBudgetMxn / Math.max(slots.length, 1)))
      : null;

  let slotResults: ShopProduct[][] = [];
  try {
    slotResults = await Promise.all(
      slots.map((slot) =>
        fetchSlotProducts({
          slot,
          budgetCap: perPieceCap,
          sort: filters.sort,
          dressBias: bias,
        }),
      ),
    );
  } catch (error) {
    throw new Error(
      friendlyShoppingError(error, slots[0]?.query.split(/\s+/).slice(0, 3).join(" ")),
    );
  }

  const products = dedupeProducts(slotResults.flat());
  if (!products.length) {
    throw new Error(
      friendlyShoppingError(
        "Google hasn't returned any results for this query",
        slots[0]?.query || "ropa",
      ),
    );
  }

  return {
    reply: scan.message,
    products,
    outfitSlots: slots.map((slot) => ({ role: slot.role, label: slot.label })),
  };
}

/** Plan con IA + resultados reales de Google Shopping (foto, precio y link de tienda). */
export async function searchShopProducts(input: {
  mode: "recommend" | "search" | "outfit";
  query?: string;
  profile?: ShopProfile;
  filters?: ShopFilters;
  visited?: { name: string; priceLabel?: string }[];
}): Promise<ShopSearchResult> {
  const filters = normalizeFilters(input.filters);
  const profile = input.profile;

  if (input.mode === "outfit") {
    return searchOutfitProducts({
      query: input.query,
      profile,
      filters,
      visited: input.visited,
    });
  }

  const plan = await planQueries({
    mode: input.mode,
    query: input.query,
    profile,
    filters,
    visited: input.visited,
  });
  const bias = dressBias(profile);
  const primaryQuery =
    bias && !plan.primaryQuery.includes(bias)
      ? `${plan.primaryQuery} ${bias}`.trim()
      : plan.primaryQuery;
  const similarQuery =
    bias && !plan.similarQuery.includes(bias)
      ? `${plan.similarQuery} ${bias}`.trim()
      : plan.similarQuery;
  const relevanceAnchor =
    input.mode === "search" ? input.query?.trim() || primaryQuery : primaryQuery;
  const shortHint = primaryQuery.split(/\s+/).slice(0, 3).join(" ");

  let exact: ShopProduct[] = [];
  let similar: ShopProduct[] = [];
  try {
    [exact, similar] = await Promise.all([
      fetchGoogleShopping({ query: primaryQuery, match: "exact", limit: 10 }),
      fetchGoogleShopping({ query: similarQuery, match: "similar", limit: 8 }),
    ]);
  } catch (error) {
    throw new Error(friendlyShoppingError(error, shortHint));
  }

  const cleaned = sanitizeProducts(dedupeProducts([...exact, ...similar]));
  const relevant = filterByRelevance(cleaned, relevanceAnchor, bias);
  const products = sortProducts(filterByMaxBudget(relevant, filters.maxBudgetMxn), filters.sort);

  if (!products.length) {
    throw new Error(
      friendlyShoppingError(
        "Google hasn't returned any results for this query",
        shortHint || "chamarra de cuero",
      ),
    );
  }

  return {
    reply: plan.reply,
    products: products.slice(0, 10),
  };
}
