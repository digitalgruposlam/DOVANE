import { completeJsonText } from "./textProviders.js";
import { planDiversity } from "./outfitDiversity.js";

export type VaneWardrobeItem = {
  id: string;
  name: string;
  step: "arriba" | "abajo" | "calzado" | "extras";
  subtype: string;
};

export type VaneProfile = {
  name?: string;
  heightCm?: number;
  weightKg?: number;
  topSize?: string;
  pantsSize?: string;
  shoeSize?: string;
  /** Preferencia de vestir (no género). */
  dressPreference?: "mujer" | "hombre" | "indistinto";
};

export type VaneOutfitResult = {
  reply: string;
  itemIds: string[];
  score: number;
  reasons: string[];
  wardrobeGap?: boolean;
};

const SYSTEM = `Eres VANE, el stylist IA de DOVANE. Hablas en español de tú, breve y claro.
Armas outfits SOLO con prendas del armario del usuario (ids que te pasan).

Te basas en:
1) Teoría del color (complementarios, análogos, monocromáticos, neutros, temperatura).
2) Proporciones y siluetas (oversize+ajustado, holgado+recto, equilibrio de volúmenes).
3) Texturas (contraste o armonía de materiales).
4) Capas / layering.
5) Puntos focales (una pieza protagonista, no varias compitiendo).
6) Coherencia estética (mismo lenguaje de estilo).
7) Adecuación climática.
8) Colorimetría / cuerpo del usuario (estatura, peso, tallas si vienen).
9) Preferencia de vestir del usuario (como mujer, como hombre o indistinto). NO es género: úsala solo para orientar siluetas, cortes y catálogo de estilo.
10) Adecuación a la ocasión (evento, formalidad, actividad).
11) Versatilidad cuando el contexto lo permita.
12) Si el armario NO tiene prendas típicas de la ocasión, igual arma lo mejor posible PERO en "reply" dilo con honestidad y sugiere qué agregar (ej. traje de baño, short, vestido de noche).

Pesos al puntuar: color 20%, proporciones 20%, coherencia 20%, ocasión 15%, textura 10%, versatilidad 10%, clima 5%.
Si hay desajuste fuerte de ocasión, baja el score (máx 70) y marca wardrobeGap=true.

Reglas de salida:
- Elige exactamente 1 "arriba", 1 "abajo", 1 "calzado".
- "extras" es opcional: 0 a 2 ids.
- Solo ids que existan en el armario.
- Responde SOLO JSON:
{"reply":"2-4 frases al usuario","itemIds":["..."],"score":0-100,"reasons":["motivo corto","motivo corto"],"wardrobeGap":true|false,"anchorIncompatible":true|false}
anchorIncompatible solo puede ser true si una petición explícita del usuario impide usar la prenda ancla.`;

const OUTFIT_SCHEMA = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING" },
    itemIds: { type: "ARRAY", items: { type: "STRING" } },
    score: { type: "NUMBER" },
    reasons: { type: "ARRAY", items: { type: "STRING" } },
    wardrobeGap: { type: "BOOLEAN" },
    anchorIncompatible: { type: "BOOLEAN" },
  },
  required: ["reply", "itemIds", "score", "reasons", "wardrobeGap", "anchorIncompatible"],
};

type OccasionHint = {
  label: string;
  keywords: RegExp;
  needed: RegExp;
};

const OCCASIONS: OccasionHint[] = [
  {
    label: "playa/piscina",
    keywords: /piscina|playa|baño|alberca|mar|verano\s*extremo|traje\s*de\s*ba[nñ]o/,
    needed: /ba[nñ]o|bikini|swim|short|chancla|sandalia|top\s*deport/,
  },
  {
    label: "gym/deporte",
    keywords: /gym|gimnasio|correr|running|entren|sport|deporte/,
    needed: /sport|deport|legging|tennis|tenis|hoodie|dry.?fit/,
  },
  {
    label: "formal/boda",
    keywords: /boda|gala|formal|entrevista|oficina\s*elegante|black\s*tie/,
    needed: /vestido|traje|camisa|blazer|zapato|tac[oó]n|heel|smokin/,
  },
  {
    label: "lluvia/frío",
    keywords: /lluvia|fr[ií]o|invierno|nieve/,
    needed: /chamarra|abrigo|botas|su[eé]ter|hoodie|impermeable/,
  },
];

function detectWardrobeGap(message: string, wardrobe: VaneWardrobeItem[]): string | null {
  const text = message.toLowerCase();
  const catalog = wardrobe
    .map((item) => `${item.name} ${item.subtype} ${item.step}`.toLowerCase())
    .join(" | ");

  for (const occasion of OCCASIONS) {
    if (!occasion.keywords.test(text)) continue;
    if (occasion.needed.test(catalog)) return null;
    return occasion.label;
  }
  return null;
}

function parseResult(
  text: string,
  wardrobe: VaneWardrobeItem[],
  forcedGapLabel: string | null,
): VaneOutfitResult & { anchorIncompatible: boolean } {
  let parsed: Partial<VaneOutfitResult> & { anchorIncompatible?: boolean };
  try {
    parsed = JSON.parse(text) as Partial<VaneOutfitResult> & { anchorIncompatible?: boolean };
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("JSON inválido");
  } catch {
    throw new Error("VANE devolvió una respuesta inválida. Inténtalo otra vez.");
  }

  const byId = new Map(wardrobe.map((item) => [item.id, item]));
  if (
    typeof parsed.reply !== "string" || !parsed.reply.trim() ||
    typeof parsed.score !== "number" || !Number.isFinite(parsed.score) ||
    !Array.isArray(parsed.reasons) || !parsed.reasons.every((reason) => typeof reason === "string")
  ) {
    throw new Error("VANE devolvió una respuesta inválida. Inténtalo otra vez.");
  }
  const rawIds = Array.isArray(parsed.itemIds) ? parsed.itemIds.map(String) : [];
  const picked = rawIds.map((id) => byId.get(id)).filter((item): item is VaneWardrobeItem => Boolean(item));
  if (
    picked.length !== rawIds.length ||
    new Set(rawIds).size !== rawIds.length ||
    (["arriba", "abajo", "calzado"] as const).some(
      (step) => picked.filter((item) => item.step === step).length !== 1,
    ) ||
    picked.filter((item) => item.step === "extras").length > 2
  ) {
    throw new Error("VANE no pudo formar un outfit válido. Inténtalo otra vez.");
  }
  const arriba = picked.find((item) => item.step === "arriba")!;
  const abajo = picked.find((item) => item.step === "abajo")!;
  const calzado = picked.find((item) => item.step === "calzado")!;
  const extras = picked.filter((item) => item.step === "extras").slice(0, 2);

  const itemIds = [arriba, abajo, calzado, ...extras].map((item) => item.id);

  let score = Math.max(0, Math.min(100, Math.round(parsed.score)));
  const reasons = parsed.reasons.filter(Boolean).slice(0, 4);
  let reply = parsed.reply.trim().slice(0, 420);

  const wardrobeGap = Boolean(parsed.wardrobeGap) || Boolean(forcedGapLabel);
  if (forcedGapLabel) {
    score = Math.min(score, 68);
    const tip = `Aún no tienes prendas típicas de ${forcedGapLabel} en tu armario; te armé lo más cercano con lo que hay. Te sugiero agregar piezas de esa ocasión.`;
    if (!/aún no tienes|no tienes prendas|te sugiero agregar/i.test(reply)) {
      reply = `${reply} ${tip}`.trim().slice(0, 480);
    }
  }

  return { reply, itemIds, score, reasons, wardrobeGap, anchorIncompatible: parsed.anchorIncompatible === true };
}

export async function generateVaneOutfit(input: {
  message: string;
  wardrobe: VaneWardrobeItem[];
  profile?: VaneProfile;
  history?: string[][];
  revision?: boolean;
  quick?: boolean;
  currentItemIds?: string[];
}): Promise<VaneOutfitResult> {
  if (!input.wardrobe.length) {
    throw new Error("No hay prendas en el armario.");
  }

  const gapLabel = detectWardrobeGap(input.message, input.wardrobe);
  const diversity = planDiversity(input.wardrobe, input.history ?? [], Boolean(input.revision));

  const dressLine =
    input.profile?.dressPreference === "mujer"
      ? "Preferencia de vestir: como mujer (orienta siluetas/estética femenina; no asumas género)."
      : input.profile?.dressPreference === "hombre"
        ? "Preferencia de vestir: como hombre (orienta siluetas/estética masculina; no asumas género)."
        : input.profile?.dressPreference === "indistinto"
          ? "Preferencia de vestir: indistinto (puedes mezclar sin limitar por estética binaria)."
          : null;

  const profileLines = [
    input.profile?.name ? `Nombre: ${input.profile.name}` : null,
    input.profile?.heightCm ? `Estatura: ${input.profile.heightCm} cm` : null,
    input.profile?.weightKg ? `Peso: ${input.profile.weightKg} kg` : null,
    input.profile?.topSize ? `Talla arriba: ${input.profile.topSize}` : null,
    input.profile?.pantsSize ? `Talla abajo: ${input.profile.pantsSize}` : null,
    input.profile?.shoeSize ? `Calzado: ${input.profile.shoeSize}` : null,
    dressLine,
    gapLabel
      ? `AVISO ARMARIO: no parece haber prendas típicas de ${gapLabel}. Sé honesta en reply y sugiere qué agregar.`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  const wardrobeLines = diversity.ordered
    .map((item) => `- ${item.id} | ${item.step} | ${item.subtype} | ${item.name}`)
    .join("\n");

  const diversityLines = [
    input.revision && input.currentItemIds?.length
      ? `OUTFIT ACTUAL: ${input.currentItemIds.join(" + ")}. Conserva sus prendas salvo que el cambio pedido requiera sustituirlas.`
      : null,
    diversity.anchor
      ? `PRENDA ANCLA: ${diversity.anchor.id} | ${diversity.anchor.step} | ${diversity.anchor.name}. ${input.quick ? "Inclúyela obligatoriamente." : "Inclúyela obligatoriamente salvo que una petición explícita del usuario lo impida; en ese caso marca anchorIncompatible=true."}`
      : null,
    diversity.recent.length
      ? `COMBINACIONES RECIENTES (evita repetirlas cuando sea posible):\n${diversity.recent.map((ids) => ids.join(" + ")).join("\n")}`
      : null,
    "Prioriza prendas menos recomendadas cuando encajen; nunca ignores una petición explícita por variar.",
  ].filter(Boolean).join("\n");

  const prompt = `${SYSTEM}

PERFIL:
${profileLines || "Sin métricas extra."}

ARMARIO (${input.wardrobe.length} prendas):
${wardrobeLines}

VARIEDAD:
${diversityLines}

CONTEXTO DEL USUARIO:
${input.message.trim()}`;

  const options = { temperature: 0.85, topP: 0.95, responseSchema: OUTFIT_SCHEMA };
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await completeJsonText(
      attempt ? `${prompt}\nRecuerda: debes incluir la prenda ancla ${diversity.anchor?.id}.` : prompt,
      options,
    );
    const { anchorIncompatible, ...result } = parseResult(text, input.wardrobe, gapLabel);
    if (
      !diversity.anchor ||
      result.itemIds.includes(diversity.anchor.id) ||
      (!input.quick && anchorIncompatible)
    ) return result;
  }
  throw new Error("VANE no pudo incluir la prenda elegida. Inténtalo otra vez.");
}
