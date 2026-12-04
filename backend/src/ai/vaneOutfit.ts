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
};

export type VaneOutfitResult = {
  reply: string;
  itemIds: string[];
  score: number;
  reasons: string[];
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
9) Adecuación a la ocasión (evento, formalidad, actividad).
10) Versatilidad cuando el contexto lo permita.

También: armario activo del usuario, reglas de estilo personal (si hay), métricas corporales y el contexto que el usuario escribió (evento, clima, lo que quiere).

Pesos al puntuar: color 20%, proporciones 20%, coherencia 20%, ocasión 15%, textura 10%, versatilidad 10%, clima 5%.

Reglas de salida:
- Elige exactamente 1 "arriba", 1 "abajo", 1 "calzado".
- "extras" es opcional: 0 a 2 ids.
- Solo ids que existan en el armario.
- Responde SOLO JSON:
{"reply":"2-4 frases al usuario explicando el look","itemIds":["..."],"score":0-100,"reasons":["motivo corto","motivo corto"]}`;

function parseResult(text: string, wardrobe: VaneWardrobeItem[]): VaneOutfitResult {
  let parsed: Partial<VaneOutfitResult> = {};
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

  const score =
    typeof parsed.score === "number" && Number.isFinite(parsed.score)
      ? Math.max(0, Math.min(100, Math.round(parsed.score)))
      : 78;

  const reasons = Array.isArray(parsed.reasons)
    ? parsed.reasons.map(String).filter(Boolean).slice(0, 4)
    : ["Armonía de color", "Ajuste a la ocasión"];

  const reply =
    typeof parsed.reply === "string" && parsed.reply.trim()
      ? parsed.reply.trim().slice(0, 420)
      : "Armé este look con tu armario según lo que me contaste.";

  return { reply, itemIds, score, reasons };
}

export async function generateVaneOutfit(input: {
  message: string;
  wardrobe: VaneWardrobeItem[];
  profile?: VaneProfile;
}): Promise<VaneOutfitResult> {
  if (!input.wardrobe.length) {
    throw new Error("No hay prendas en el armario.");
  }

  const profileLines = [
    input.profile?.name ? `Nombre: ${input.profile.name}` : null,
    input.profile?.heightCm ? `Estatura: ${input.profile.heightCm} cm` : null,
    input.profile?.weightKg ? `Peso: ${input.profile.weightKg} kg` : null,
    input.profile?.topSize ? `Talla arriba: ${input.profile.topSize}` : null,
    input.profile?.pantsSize ? `Talla abajo: ${input.profile.pantsSize}` : null,
    input.profile?.shoeSize ? `Calzado: ${input.profile.shoeSize}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const wardrobeLines = input.wardrobe
    .map((item) => `- ${item.id} | ${item.step} | ${item.subtype} | ${item.name}`)
    .join("\n");

  const prompt = `${SYSTEM}

PERFIL:
${profileLines || "Sin métricas extra."}

ARMARIO:
${wardrobeLines}

CONTEXTO DEL USUARIO:
${input.message.trim()}`;

  const text = await completeJsonText(prompt);
  return parseResult(text, input.wardrobe);
}
