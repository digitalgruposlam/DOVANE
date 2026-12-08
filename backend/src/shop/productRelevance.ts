/** Relevancia de títulos vs pedido del usuario (post SerpAPI). */

function fold(text: string) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Typos / sinónimos frecuentes antes de buscar. */
const TYPO_MAP: Record<string, string> = {
  camarra: "chamarra",
  camarras: "chamarras",
  chamara: "chamarra",
  chamaras: "chamarras",
  zapatillas: "tenis",
  sneakers: "tenis",
  jeans: "jeans",
  pantalones: "pantalon",
  pantalon: "pantalon",
  sueter: "sueter",
  sweater: "sueter",
};

/**
 * Familias de prenda (orden importa: más específico primero).
 * Si el usuario pide una, no aceptar otra familia.
 */
const GARMENT_FAMILIES: { id: string; tokens: string[] }[] = [
  {
    id: "gorra",
    tokens: ["gorra", "gorras", "cap", "caps", "snapback", "beanie", "sombrero", "hat", "hats"],
  },
  {
    id: "bolsa",
    tokens: [
      "bolsa",
      "bolso",
      "mochila",
      "bag",
      "bags",
      "backpack",
      "tote",
      "duffel",
      "maletin",
      "cartera",
      "wallet",
      "purse",
      "handbag",
      "crossbody",
      "clutch",
    ],
  },
  {
    id: "tenis",
    tokens: ["tenis", "sneakers", "sneaker", "zapatillas", "running", "deportivo"],
  },
  {
    id: "botas",
    tokens: ["botas", "boots", "bota", "cowboy", "combat", "hiking"],
  },
  {
    id: "zapatos",
    tokens: ["zapatos", "zapato", "loafers", "loafer", "mocasin", "oxford", "derby", "formal"],
  },
  {
    id: "chamarra",
    tokens: [
      "chamarra",
      "chamarras",
      "chaqueta",
      "chaquetas",
      "cazadora",
      "jacket",
      "jackets",
      "bomber",
      "puffer",
      "parka",
      "abrigo",
      "coat",
      "blazer",
      "trench",
    ],
  },
  {
    id: "camisa",
    tokens: ["camisa", "camisas", "shirt", "shirts", "oxford", "guayabera"],
  },
  {
    id: "playera",
    tokens: ["playera", "playeras", "camiseta", "camisetas", "tshirt", "t-shirt", "tee", "polo"],
  },
  {
    id: "sudadera",
    tokens: [
      "sudadera",
      "sudaderas",
      "hoodie",
      "hoodies",
      "crewneck",
      "sweater",
      "sueter",
      "sueters",
      "mock neck",
      "turtleneck",
      "cuello alto",
    ],
  },
  {
    id: "pantalon",
    tokens: [
      "pantalon",
      "pantalones",
      "jeans",
      "jean",
      "cargo",
      "chino",
      "jogger",
      "pants",
      "trousers",
      "plisado",
      "pliegues",
    ],
  },
  {
    id: "vestido",
    tokens: ["vestido", "vestidos", "dress", "dresses"],
  },
  {
    id: "falda",
    tokens: ["falda", "faldas", "skirt", "skirts"],
  },
];

const MATERIAL_ALIASES: Record<string, string[]> = {
  cuero: ["cuero", "leather", "piel", "gamuza", "suede"],
  denim: ["denim", "mezclilla", "jean"],
  algodon: ["algodon", "cotton"],
  lana: ["lana", "wool"],
  punto: ["punto", "knit", "ribbed", "canalado"],
};

/** Colores: si el pedido pide uno, el título DEBE confirmarlo. */
const COLOR_GROUPS: Record<string, string[]> = {
  negro: ["negro", "negra", "negros", "negras", "black"],
  blanco: ["blanco", "blanca", "blancos", "blancas", "white", "ivory", "offwhite"],
  beige: ["beige", "crema", "cream", "arena", "camel", "khaki", "tan", "nude", "hueso"],
  gris: ["gris", "gray", "grey", "plata", "silver", "charcoal"],
  marron: ["marron", "brown", "cafe", "chocolate", "castano", "taupe", "cognac"],
  azul: ["azul", "blue", "navy", "marino"],
  verde: ["verde", "green", "oliva", "olive", "militar", "forest"],
  rojo: ["rojo", "roja", "red", "bordo", "burgundy"],
  rosa: ["rosa", "pink", "fucsia"],
  amarillo: ["amarillo", "amarilla", "yellow", "mostaza"],
  morado: ["morado", "morada", "purple", "lila", "violeta", "magenta"],
  naranja: ["naranja", "orange", "cobre"],
};

/** Colores que chocan fuerte. */
const COLOR_CONFLICTS: Record<string, string[]> = {
  negro: ["blanco", "beige", "amarillo", "rosa", "gris", "morado"],
  blanco: ["negro", "marron", "azul", "verde", "rojo", "beige", "morado"],
  beige: ["negro", "blanco", "azul", "rojo", "morado", "verde", "naranja", "rosa", "amarillo"],
  marron: ["blanco", "negro", "azul", "verde", "morado", "rojo", "gris", "naranja"],
  azul: ["rojo", "naranja", "beige", "marron"],
  verde: ["rojo", "rosa", "blanco", "morado", "marron", "naranja", "amarillo", "azul", "gris"],
  rojo: ["verde", "azul", "blanco", "naranja"],
  morado: ["marron", "verde", "amarillo", "negro"],
  gris: ["negro", "blanco", "beige", "marron", "naranja"],
  naranja: ["azul", "verde", "beige", "marron", "negro", "rosa"],
};

const STOP = new Set([
  "de",
  "la",
  "el",
  "los",
  "las",
  "un",
  "una",
  "para",
  "con",
  "y",
  "o",
  "en",
  "del",
  "al",
  "mi",
  "mis",
  "nuevo",
  "nueva",
  "talla",
  "hombre",
  "mujer",
  "unisex",
  "color",
  "solido",
  "premium",
]);

export function normalizeShopQueryText(input: string): string {
  const folded = fold(input);
  return folded
    .split(" ")
    .map((token) => TYPO_MAP[token] ?? token)
    .filter(Boolean)
    .join(" ");
}

function detectFamily(text: string): string | null {
  const f = fold(text);
  for (const family of GARMENT_FAMILIES) {
    if (family.tokens.some((token) => f.includes(token))) return family.id;
  }
  return null;
}

export function detectGarmentFamily(text: string): string | null {
  return detectFamily(text);
}

/** Bolso/mochila ≠ cartera/clutch; evita basura en “bolso beige”. */
export function clashesBagSubtype(query: string, productName: string): boolean {
  const q = fold(query);
  const title = fold(productName);
  if (!q || !title) return false;

  const queryWantsBag =
    /\b(bolso|bolsa|bolsas|mochila|tote|backpack|duffel|crossbody|bag|bags)\b/.test(q) &&
    !/\b(cartera|wallet|clutch|purse)\b/.test(q);
  const queryWantsWallet = /\b(cartera|wallet|clutch|purse)\b/.test(q);

  const titleIsWallet = /\b(cartera|wallet|wallets|clutch|purse|purses|wristlet|portatil)\b/.test(
    title,
  );
  const titleIsBag = /\b(bolso|bolsa|mochila|tote|backpack|duffel|crossbody|handbag)\b/.test(
    title,
  );

  if (queryWantsBag && titleIsWallet && !titleIsBag) return true;
  if (queryWantsWallet && titleIsBag && !titleIsWallet) return true;
  return false;
}

function familyTokens(id: string): string[] {
  return GARMENT_FAMILIES.find((item) => item.id === id)?.tokens ?? [];
}

function materialHints(query: string): string[][] {
  const f = fold(query);
  const groups: string[][] = [];
  for (const [key, aliases] of Object.entries(MATERIAL_ALIASES)) {
    if (aliases.some((alias) => f.includes(alias)) || f.includes(key)) {
      groups.push(aliases);
    }
  }
  return groups;
}

function detectRequestedColors(query: string): string[] {
  const f = fold(query);
  const found: string[] = [];
  for (const [id, aliases] of Object.entries(COLOR_GROUPS)) {
    if (aliases.some((alias) => f.includes(alias))) found.push(id);
  }
  return found;
}

function titleHasColor(title: string, colorId: string): boolean {
  const aliases = COLOR_GROUPS[colorId] ?? [];
  return aliases.some((alias) => {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`).test(title);
  });
}

/** Otro color nombrado en el título (verde+amarillo, beige+navy, blanco+negro). */
function hasOtherNamedColor(query: string, title: string): boolean {
  const requested = new Set(detectRequestedColors(query));
  if (!requested.size) return false;
  return detectRequestedColors(title).some((id) => !requested.has(id));
}

/** true si el título menciona un color que choca con el pedido. */
export function hasConflictingColor(query: string, productName: string): boolean {
  const title = fold(productName);
  const requested = detectRequestedColors(query);
  if (!requested.length) return false;

  for (const colorId of requested) {
    const conflicts = COLOR_CONFLICTS[colorId] ?? [];
    const hasRequested = titleHasColor(title, colorId);
    const hasConflict = conflicts.some((other) => titleHasColor(title, other));
    if (hasConflict && !hasRequested) return true;
  }
  return false;
}

/** Título confirma al menos uno de los colores pedidos. */
export function titleMatchesRequestedColor(query: string, productName: string): boolean {
  const requested = detectRequestedColors(query);
  if (!requested.length) return true;
  const title = fold(productName);
  return requested.some((id) => titleHasColor(title, id));
}

/** Asegura que el color primario quede en la query de shopping. */
export function ensureColorInQuery(query: string, colorPrimary?: string | null): string {
  const base = normalizeShopQueryText(query);
  const color = normalizeShopQueryText(String(colorPrimary ?? ""));
  if (!color) return base;
  if (detectRequestedColors(base).length) return base;
  const token = color.split(" ")[0];
  return `${token} ${base}`.replace(/\s+/g, " ").trim();
}

/** Query más estricta poniendo el color al frente. */
export function boostColorQuery(query: string): string {
  const q = normalizeShopQueryText(query);
  const colors = detectRequestedColors(q);
  if (!colors.length) return q;
  const aliases = COLOR_GROUPS[colors[0]] ?? [];
  const token = aliases[0] ?? colors[0];
  const without = q
    .split(" ")
    .filter((w) => !(COLOR_GROUPS[colors[0]] ?? []).includes(w))
    .join(" ");
  return `${token} ${without}`.replace(/\s+/g, " ").trim();
}

function queryKeywords(query: string): string[] {
  return normalizeShopQueryText(query)
    .split(" ")
    .filter((token) => token.length > 2 && !STOP.has(token));
}

export type DressBias = "mujer" | "hombre" | "";

export type RelevanceHit = {
  score: number;
  keep: boolean;
};

/** Títulos marcados para el otro catálogo (hombre/mujer). */
export function clashesDressBias(productName: string, bias: DressBias): boolean {
  if (!bias) return false;
  const title = fold(productName);
  if (bias === "hombre") {
    return (
      /\b(para mujer|mujer|womens|women'?s|ladies|dama|damas|girl|girls|female)\b/.test(title) ||
      title.includes(" para mujer")
    );
  }
  if (bias === "mujer") {
    return (
      /\b(para hombre|hombre|mens|men'?s|male|caballero|caballeros)\b/.test(title) ||
      title.includes(" para hombre")
    );
  }
  return false;
}

export type RelevanceOptions = {
  /** Si false, no exige el color en el título (sigue rechazando choques fuertes). */
  requireColorInTitle?: boolean;
};

const BAG_TITLE_RE =
  /\b(cartera|bolsa|bolso|bolsos|wallet|wallets|purse|purses|tote|totes|backpack|handbag|handbags|crossbody|clutch|duffel|mochila)\b/;

/** Score 0–100. keep=false → descartar del catálogo. */
export function scoreProductRelevance(
  query: string,
  productName: string,
  dressBias: DressBias = "",
  options: RelevanceOptions = {},
): RelevanceHit {
  const requireColorInTitle = options.requireColorInTitle !== false;
  const q = normalizeShopQueryText(query);
  const title = fold(productName);
  if (!q || !title) return { score: 0, keep: false };

  if (clashesDressBias(title, dressBias)) {
    return { score: 0, keep: false };
  }

  const family = detectFamily(q);
  const titleFamily = detectFamily(title);
  const keywords = queryKeywords(q);
  const materials = materialHints(q);
  const requestedColors = detectRequestedColors(q);

  // Color opuesto o un segundo color en el título → fuera.
  if (hasConflictingColor(q, title) || hasOtherNamedColor(q, title)) {
    return { score: 0, keep: false };
  }

  // El color pedido tiene que estar en el título. Sin fallback a otro color.
  if (
    requireColorInTitle &&
    requestedColors.length &&
    !requestedColors.some((id) => titleHasColor(title, id))
  ) {
    return { score: 0, keep: false };
  }

  // Familia cruzada (gorra vs bolsa/cartera, tenis vs botas).
  if (family && titleFamily && family !== titleFamily) {
    return { score: 0, keep: false };
  }
  // Gorra / ropa: nunca colar bolsas aunque el título sea raro.
  if (family && family !== "bolsa" && (titleFamily === "bolsa" || BAG_TITLE_RE.test(title))) {
    return { score: 0, keep: false };
  }
  // Bolso ≠ cartera/clutch.
  if (family === "bolsa" && clashesBagSubtype(q, title)) {
    return { score: 0, keep: false };
  }
  // Catálogo hombre: evita carteras/clutch de mano femeninas.
  if (
    dressBias === "hombre" &&
    family === "bolsa" &&
    /\b(cartera de mano|handbag|purse|clutch|wristlet|bolso de mujer|tote bag)\b/.test(title)
  ) {
    return { score: 0, keep: false };
  }

  let score = 0;

  if (family) {
    const inFamily = familyTokens(family).some((token) => title.includes(token));
    if (!inFamily) {
      return { score: 0, keep: false };
    }
    score += 45;
  }

  for (const colorId of requestedColors) {
    if (titleHasColor(title, colorId)) score += 40;
  }

  for (const group of materials) {
    const hasMaterial = group.some((alias) => title.includes(alias));
    if (!hasMaterial) score -= 15;
    else score += 20;
  }

  let keywordHits = 0;
  for (const word of keywords) {
    if (title.includes(word)) {
      keywordHits += 1;
      score += 8;
    } else {
      const isFamilyWord = family ? familyTokens(family).includes(word) : false;
      const isMaterialWord = materials.some((group) => group.includes(word));
      const isColorWord = requestedColors.some((id) => (COLOR_GROUPS[id] ?? []).includes(word));
      if (!isFamilyWord && !isMaterialWord && !isColorWord) score -= 2;
    }
  }

  if (family === "chamarra" || family === "camisa" || family === "sudadera" || family === "playera") {
    if (/\b(game over|joy to the world|graphic|estampad|disney|marvel|nfl)\b/i.test(title)) {
      score -= 40;
    }
  }

  if (!family && keywordHits === 0) return { score: 0, keep: false };

  const keep = family ? score >= 40 : keywordHits >= Math.max(1, Math.ceil(keywords.length * 0.4));
  return { score: Math.max(0, Math.min(100, score)), keep };
}

/** Si el plan de IA cambió el tipo de prenda, fuerza el query limpio del usuario. */
export function enforceQueryGarment(userQuery: string, plannedQuery: string): string {
  const user = normalizeShopQueryText(userQuery);
  const planned = normalizeShopQueryText(plannedQuery);
  const userFamily = detectFamily(user);
  if (!userFamily) return plannedQuery.trim() || userQuery.trim();

  const plannedFamily = detectFamily(planned);
  if (plannedFamily && plannedFamily !== userFamily) {
    const bias = planned.split(" ").find((t) => t === "mujer" || t === "hombre") ?? "";
    return [user, bias].filter(Boolean).join(" ").trim();
  }
  return plannedQuery.trim() || user;
}

export function sanitizeStoreName(raw: string): string {
  let store = String(raw ?? "").replace(/\s+/g, " ").trim();
  store = store
    .replace(/ITEM[_ -]?TITLE[_ -]?GOOGLE[_ -]?CLOUD[_ -]?TRANSLATI\w*/gi, "")
    .replace(/GOOGLE[_ -]?CLOUD[_ -]?TRANSLATI\w*/gi, "")
    .replace(/\bTRANSLATI\w*\b/gi, "")
    .replace(/[-–—|:.\s]+$/g, "")
    .replace(/^[-–—|:.\s]+/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (!store || store.length < 2) return "Tienda";
  return store.slice(0, 40);
}
