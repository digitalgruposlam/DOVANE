type Provider = "gemini" | "groq" | "openrouter";

export type ScanBox = {
  /** Fracción 0–1 del ancho/alto de la imagen. */
  x: number;
  y: number;
  w: number;
  h: number;
};

export type ScanCandidate = {
  id: string;
  label: string;
  name: string;
  step?: "arriba" | "abajo" | "calzado" | "extras";
  subtype?: string;
  box: ScanBox;
};

export type GarmentScanResult = {
  accepted: boolean;
  lightOk: boolean;
  message: string;
  needsChoice?: boolean;
  candidates?: ScanCandidate[];
  name?: string;
  step?: "arriba" | "abajo" | "calzado" | "extras";
  subtype?: string;
  colorPrimary?: string;
  colorSecondary?: string;
  colorTemperature?: "warm" | "cool" | "neutral";
  material?: string;
  texture?: string;
  silhouette?: string;
  fit?: string;
  formality?: string;
  climate?: string;
  layerRole?: string;
  notes?: string;
};

const REJECTED = "Esta no. Tiene que ser una prenda de ropa o calzado.";
const BAD_LIGHT = "La luz no alcanza. Toma otra foto con mejor iluminación.";
const MULTI =
  "Hay más de una prenda. Elige cuál quieres guardar y encuádrala.";

const PROMPT = `Eres la visión de DOVANE. Analizas fotos de ropa (sueltas, en perchero, en cama o PUESTAS en una persona).
Responde SOLO JSON con esta forma exacta:
{
  "accepted": true|false,
  "lightOk": true|false,
  "needsChoice": true|false,
  "message": "frase corta en español de tú",
  "candidates": [
    {
      "id": "c1",
      "label": "etiqueta corta para el usuario",
      "name": "nombre descriptivo",
      "step": "arriba"|"abajo"|"calzado"|"extras",
      "subtype": "tipo corto 1-2 palabras",
      "box": { "x": 0.1, "y": 0.2, "w": 0.4, "h": 0.5 }
    }
  ],
  "name": "nombre descriptivo si hay UNA sola prenda clara",
  "step": "arriba"|"abajo"|"calzado"|"extras",
  "subtype": "tipo MUY corto",
  "colorPrimary": "color principal en español",
  "colorSecondary": "color secundario o vacío",
  "colorTemperature": "warm"|"cool"|"neutral",
  "material": "material aparente",
  "texture": "lisa|tejida|denim|punto|cuero|etc",
  "silhouette": "ajustada|recta|oversize|acampanada|etc",
  "fit": "slim|regular|loose|oversized",
  "formality": "casual|smart_casual|formal|sport|street",
  "climate": "calor|templado|frío|lluvia|cualquier",
  "layerRole": "base|media|abrigo|accesorio|calzado",
  "notes": "1-2 frases de moda útiles"
}

Reglas:
- Sí acepta prendas PUESTAS (persona con ropa). Describe la prenda, no a la persona.
- Si hay UNA prenda clara (o un par de calzado / un accesorio): needsChoice=false, candidates=[], rellena name/step/subtype y atributos.
- Si hay 2 o más prendas claras (ej. playera + pantalón, o varias sueltas): needsChoice=true, accepted=true, candidates con 2–5 entradas. Cada box es el recuadro de ESA prenda en fracciones 0–1 (x,y esquina superior izquierda; w,h tamaño). Deja name/step vacíos a nivel raíz.
- Si la foto es un close-up de UNA zona (solo piernas con pantalón, solo torso): trátala como UNA prenda, needsChoice=false.
- accepted=false solo si no hay ropa clara (comida, paisaje, selfie sin prenda).
- lightOk=false si la foto está muy oscura, quemada o ilegible.
- Una prenda cae en UNA sola categoría. step SIEMPRE en español exacto: arriba|abajo|calzado|extras.
- arriba (Torso): playera, camisa, suéter, hoodie, blusa, polo, top, vestido. Nunca chamarra.
- abajo (Pierna): pantalón, jeans, shorts, jogger, falda, leggings, chinos.
- calzado: tenis, zapatos, chanclas, botas.
- extras: chamarra, abrigo, blazer, gorra, bolso, reloj, lentes, bufanda.
- name y subtype SIEMPRE en español (ej. "Pantalón beige recto", subtype "Pantalón").
- Todo el texto en español.`;

export type ScanHints = {
  name?: string;
  step?: "arriba" | "abajo" | "calzado" | "extras";
  subtype?: string;
  size?: string;
  colorPrimary?: string;
};

function buildPrompt(hints?: ScanHints) {
  if (!hints) return PROMPT;
  const lines = [
    "Pistas del usuario (reintento). Úsalas para acertar:",
    hints.name ? `- Nombre sugerido: ${hints.name}` : null,
    hints.step ? `- Categoría (step) sugerida: ${hints.step}` : null,
    hints.subtype ? `- Tipo sugerido: ${hints.subtype}` : null,
    hints.size ? `- Talla: ${hints.size}` : null,
    hints.colorPrimary ? `- Color: ${hints.colorPrimary}` : null,
    "- needsChoice=false. Enfócate en UNA sola prenda (la que coincida con las pistas).",
    "- Respeta step/subtype/name del usuario si son claros; completa color, material, silueta y demás.",
    "- accepted=true si hay ropa visible aunque falte algún atributo.",
  ].filter(Boolean);
  return `${PROMPT}\n\n${lines.join("\n")}`;
}

function visionOrder(): Provider[] {
  const raw = process.env.AI_VISION_ORDER ?? "gemini,groq,openrouter";
  return raw
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter((part): part is Provider => part === "gemini" || part === "groq" || part === "openrouter");
}

function extractOpenAiText(payload: {
  choices?: { message?: { content?: string | { type?: string; text?: string }[] } }[];
}) {
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => part.text ?? "").join("");
  }
  return "";
}

function asStep(value: unknown): GarmentScanResult["step"] | undefined {
  const step = String(value ?? "");
  if (step === "arriba" || step === "abajo" || step === "calzado" || step === "extras") return step;
  return undefined;
}

function asTemp(value: unknown): GarmentScanResult["colorTemperature"] | undefined {
  const temp = String(value ?? "");
  if (temp === "warm" || temp === "cool" || temp === "neutral") return temp;
  return undefined;
}

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function asBox(raw: unknown): ScanBox | null {
  if (!raw || typeof raw !== "object") return null;
  const box = raw as Record<string, unknown>;
  const x = clamp01(Number(box.x));
  const y = clamp01(Number(box.y));
  const w = clamp01(Number(box.w));
  const h = clamp01(Number(box.h));
  if (w < 0.05 || h < 0.05) return null;
  return {
    x,
    y,
    w: Math.min(w, 1 - x),
    h: Math.min(h, 1 - y),
  };
}

function placeGarment(
  step: GarmentScanResult["step"] | undefined,
  subtype: string | undefined,
  name: string | undefined,
): { step: NonNullable<GarmentScanResult["step"]>; subtype: string } | null {
  const free = (subtype ?? "").trim();
  const text = `${name ?? ""} ${free}`.toLowerCase();

  let nextStep: NonNullable<GarmentScanResult["step"]> | undefined;
  if (/lente|gafas|anteojo|bufanda|cinturon|cinturón|corbata|pañuelo|arete|collar|pulsera|scarf|belt|watch/.test(text)) {
    nextStep = "extras";
  } else if (/chamarra|chaqueta|jacket|abrigo|blazer|cazadora|coat|parka/.test(text)) {
    nextStep = "extras";
  } else if (/gorra|cachucha|gorro|\bcap\b|beanie|hat\b/.test(text)) {
    nextStep = "extras";
  } else if (/bolso|mochila|cartera|bag\b|backpack|purse/.test(text)) {
    nextStep = "extras";
  } else if (/reloj/.test(text)) {
    nextStep = "extras";
  } else if (/bota|chancla|sandalia|zapato|tac[oó]n|oxford|mocas|tenis|sneaker|zapatilla|shoe|boot|heel/.test(text)) {
    nextStep = "calzado";
  } else if (/short|jogger|jean|pantal|falda|legging|pants|trousers|chino|skirt|cargo/.test(text)) {
    nextStep = "abajo";
  } else if (
    /hoodie|sudadera|su[eé]ter|sweater|camisa|blusa|playera|camiseta|polo|\btop\b|shirt|tee\b|t-shirt|blouse|dress|vestido/.test(
      text,
    )
  ) {
    nextStep = "arriba";
  } else if (step === "arriba" || step === "abajo" || step === "calzado" || step === "extras") {
    nextStep = step;
  }

  if (!nextStep) return null;
  return {
    step: nextStep,
    subtype: free || (name ?? "").trim() || "Prenda",
  };
}

function parseCandidates(raw: unknown): ScanCandidate[] {
  if (!Array.isArray(raw)) return [];
  const out: ScanCandidate[] = [];
  raw.slice(0, 5).forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return;
    const row = entry as Record<string, unknown>;
    const box = asBox(row.box);
    if (!box) return;
    const name = String(row.name ?? row.label ?? "").trim() || `Prenda ${index + 1}`;
    const subtype = String(row.subtype ?? "").trim();
    const placed = placeGarment(asStep(row.step), subtype, name);
    out.push({
      id: String(row.id ?? `c${index + 1}`).trim() || `c${index + 1}`,
      label: String(row.label ?? name).trim() || name,
      name,
      step: placed?.step,
      subtype: placed?.subtype || subtype || "Prenda",
      box,
    });
  });
  return out;
}

function parseScan(text: string): GarmentScanResult {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const accepted = parsed.accepted === true;
    const lightOk = parsed.lightOk !== false;
    if (!accepted) {
      return {
        accepted: false,
        lightOk,
        message: cleanMessage(String(parsed.message ?? ""), REJECTED),
      };
    }
    if (!lightOk) {
      return {
        accepted: true,
        lightOk: false,
        message: cleanMessage(String(parsed.message ?? ""), BAD_LIGHT),
        name: String(parsed.name ?? "").trim() || undefined,
        step: asStep(parsed.step),
        subtype: String(parsed.subtype ?? "").trim() || undefined,
      };
    }

    const candidates = parseCandidates(parsed.candidates);
    const wantsChoice = parsed.needsChoice === true || candidates.length > 1;
    if (wantsChoice && candidates.length >= 2) {
      return {
        accepted: true,
        lightOk: true,
        needsChoice: true,
        candidates,
        message: cleanMessage(String(parsed.message ?? ""), MULTI),
      };
    }

    if (candidates.length === 1) {
      const only = candidates[0];
      const placed = placeGarment(only.step, only.subtype, only.name);
      if (!placed) return { accepted: false, lightOk: true, message: REJECTED };
      return {
        accepted: true,
        lightOk: true,
        message: cleanMessage(String(parsed.message ?? ""), "Prenda lista."),
        name: only.name,
        step: placed.step,
        subtype: placed.subtype,
        colorPrimary: String(parsed.colorPrimary ?? "desconocido").trim() || "desconocido",
        colorSecondary: String(parsed.colorSecondary ?? "").trim() || undefined,
        colorTemperature: asTemp(parsed.colorTemperature),
        material: String(parsed.material ?? "").trim() || undefined,
        texture: String(parsed.texture ?? "").trim() || undefined,
        silhouette: String(parsed.silhouette ?? "").trim() || undefined,
        fit: String(parsed.fit ?? "").trim() || undefined,
        formality: String(parsed.formality ?? "").trim() || undefined,
        climate: String(parsed.climate ?? "").trim() || undefined,
        layerRole: String(parsed.layerRole ?? "").trim() || undefined,
        notes: String(parsed.notes ?? "").trim() || undefined,
      };
    }

    const name = String(parsed.name ?? "").trim() || "Prenda";
    const placed = placeGarment(asStep(parsed.step), String(parsed.subtype ?? "").trim(), name);
    if (!placed) {
      return { accepted: false, lightOk: true, message: REJECTED };
    }
    return {
      accepted: true,
      lightOk: true,
      message: cleanMessage(String(parsed.message ?? ""), "Prenda lista."),
      name,
      step: placed.step,
      subtype: placed.subtype,
      colorPrimary: String(parsed.colorPrimary ?? "desconocido").trim() || "desconocido",
      colorSecondary: String(parsed.colorSecondary ?? "").trim() || undefined,
      colorTemperature: asTemp(parsed.colorTemperature),
      material: String(parsed.material ?? "").trim() || undefined,
      texture: String(parsed.texture ?? "").trim() || undefined,
      silhouette: String(parsed.silhouette ?? "").trim() || undefined,
      fit: String(parsed.fit ?? "").trim() || undefined,
      formality: String(parsed.formality ?? "").trim() || undefined,
      climate: String(parsed.climate ?? "").trim() || undefined,
      layerRole: String(parsed.layerRole ?? "").trim() || undefined,
      notes: String(parsed.notes ?? "").trim() || undefined,
    };
  } catch {
    return { accepted: false, lightOk: true, message: REJECTED };
  }
}

function cleanMessage(message: string, fallback: string) {
  const trimmed = message.replace(/\s+/g, " ").trim();
  if (!trimmed) return fallback;
  return trimmed.length > 160 ? `${trimmed.slice(0, 157)}…` : trimmed;
}

async function scanWithGemini(
  imageBase64: string,
  mimeType: string,
  hints?: ScanHints,
): Promise<GarmentScanResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_VISION_MODEL || "gemini-3.5-flash-lite";
  if (!apiKey) throw new Error("Sin Gemini");

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: buildPrompt(hints) },
              { inline_data: { mime_type: mimeType, data: imageBase64 } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    },
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Gemini ${response.status}: ${body.slice(0, 200)}`);
  }

  const payload = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  return parseScan(text);
}

async function scanWithOpenAiCompatible(input: {
  url: string;
  apiKey: string;
  model: string;
  imageBase64: string;
  mimeType: string;
  headers?: Record<string, string>;
  label: string;
  hints?: ScanHints;
}): Promise<GarmentScanResult> {
  const response = await fetch(input.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.apiKey}`,
      ...input.headers,
    },
    body: JSON.stringify({
      model: input.model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: buildPrompt(input.hints) },
            {
              type: "image_url",
              image_url: {
                url: `data:${input.mimeType};base64,${input.imageBase64}`,
              },
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${input.label} ${response.status}: ${body.slice(0, 200)}`);
  }

  const payload = (await response.json()) as {
    choices?: { message?: { content?: string | { type?: string; text?: string }[] } }[];
  };
  return parseScan(extractOpenAiText(payload));
}

async function scanWithGroq(
  imageBase64: string,
  mimeType: string,
  hints?: ScanHints,
): Promise<GarmentScanResult> {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b";
  if (!apiKey) throw new Error("Sin Groq");

  return scanWithOpenAiCompatible({
    url: "https://api.groq.com/openai/v1/chat/completions",
    apiKey,
    model,
    imageBase64,
    mimeType,
    label: "Groq",
    hints,
  });
}

async function scanWithOpenRouter(
  imageBase64: string,
  mimeType: string,
  hints?: ScanHints,
): Promise<GarmentScanResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_VISION_MODEL || "nvidia/nemotron-3.5-super-vl:free";
  if (!apiKey) throw new Error("Sin OpenRouter");

  return scanWithOpenAiCompatible({
    url: "https://openrouter.ai/api/v1/chat/completions",
    apiKey,
    model,
    imageBase64,
    mimeType,
    label: "OpenRouter",
    hints,
    headers: {
      "HTTP-Referer": process.env.OPENROUTER_SITE_URL || "http://localhost:3000",
      "X-Title": process.env.OPENROUTER_APP_NAME || "DOVANE",
    },
  });
}

export async function scanGarment(
  imageBase64: string,
  mimeType: string,
  hints?: ScanHints,
): Promise<GarmentScanResult> {
  const providers = visionOrder();
  const errors: string[] = [];

  for (const provider of providers) {
    try {
      if (provider === "gemini") return await scanWithGemini(imageBase64, mimeType, hints);
      if (provider === "groq") return await scanWithGroq(imageBase64, mimeType, hints);
      return await scanWithOpenRouter(imageBase64, mimeType, hints);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "sin detalle";
      console.error(`Escaneo ${provider}:`, detail);
      errors.push(`${provider}: ${detail}`);
    }
  }

  console.error("Escaneo sin proveedores:", errors.join(" | "));
  throw new Error("No se pudo analizar la prenda. Inténtalo otra vez.");
}
