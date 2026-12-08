import { completeJsonText } from "./textProviders.js";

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
{"reply":"2-4 frases al usuario","itemIds":["..."],"score":0-100,"reasons":["motivo corto","motivo corto"],"wardrobeGap":true|false}`;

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
): VaneOutfitResult {
  let parsed: Partial<VaneOutfitResult> & { wardrobeGap?: boolean } = {};
  try {
    parsed = JSON.parse(text) as Partial<VaneOutfitResult>;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]) as Partial<VaneOutfitResult>;
      } catch {
        parsed = {};
      }
    }
  }

  const byId = new Map(wardrobe.map((item) => [item.id, item]));
  const rawIds = Array.isArray(parsed.itemIds) ? parsed.itemIds.map(String) : [];
  const picked = rawIds.map((id) => byId.get(id)).filter(Boolean) as VaneWardrobeItem[];

  const arriba = picked.find((item) => item.step === "arriba") ?? wardrobe.find((item) => item.step === "arriba");
  const abajo = picked.find((item) => item.step === "abajo") ?? wardrobe.find((item) => item.step === "abajo");
  const calzado =
    picked.find((item) => item.step === "calzado") ?? wardrobe.find((item) => item.step === "calzado");
  const extras = picked.filter((item) => item.step === "extras").slice(0, 2);

  const itemIds = [arriba, abajo, calzado, ...extras]
    .filter(Boolean)
    .map((item) => (item as VaneWardrobeItem).id);

  let score =
    typeof parsed.score === "number" && Number.isFinite(parsed.score)
      ? Math.max(0, Math.min(100, Math.round(parsed.score)))
      : 78;

  const reasons = Array.isArray(parsed.reasons)
    ? parsed.reasons.map(String).filter(Boolean).slice(0, 4)
    : ["Armonía de color", "Ajuste a la ocasión"];

  let reply =
    typeof parsed.reply === "string" && parsed.reply.trim()
      ? parsed.reply.trim().slice(0, 420)
      : "Armé este look con tu armario según lo que me contaste.";

  const wardrobeGap = Boolean(parsed.wardrobeGap) || Boolean(forcedGapLabel);
  if (forcedGapLabel) {
    score = Math.min(score, 68);
    const tip = `Aún no tienes prendas típicas de ${forcedGapLabel} en tu armario; te armé lo más cercano con lo que hay. Te sugiero agregar piezas de esa ocasión.`;
    if (!/aún no tienes|no tienes prendas|te sugiero agregar/i.test(reply)) {
      reply = `${reply} ${tip}`.trim().slice(0, 480);
    }
  }

  return { reply, itemIds, score, reasons, wardrobeGap };
}

export async function generateVaneOutfit(input: {
  message: string;
  wardrobe: VaneWardrobeItem[];
  profile?: VaneProfile;
}): Promise<VaneOutfitResult> {
  if (!input.wardrobe.length) {
    throw new Error("No hay prendas en el armario.");
  }

  const gapLabel = detectWardrobeGap(input.message, input.wardrobe);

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

  const wardrobeLines = input.wardrobe
    .map((item) => `- ${item.id} | ${item.step} | ${item.subtype} | ${item.name}`)
    .join("\n");

  const prompt = `${SYSTEM}

PERFIL:
${profileLines || "Sin métricas extra."}

ARMARIO (${input.wardrobe.length} prendas):
${wardrobeLines}

CONTEXTO DEL USUARIO:
${input.message.trim()}`;

  const text = await completeJsonText(prompt);
  return parseResult(text, input.wardrobe, gapLabel);
}
