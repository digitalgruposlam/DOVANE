type Provider = "gemini" | "groq" | "openrouter";

export type GarmentScanResult = {
  accepted: boolean;
  lightOk: boolean;
  message: string;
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

const REJECTED = "Esta no. Tiene que ser una sola prenda de ropa o calzado.";
const BAD_LIGHT = "La luz no alcanza. Toma otra foto con mejor iluminación.";

const PROMPT = `Eres la visión de DOVANE. Analizas UNA sola prenda (no un outfit completo ni una persona entera).
Responde SOLO JSON con esta forma exacta:
{
  "accepted": true|false,
  "lightOk": true|false,
  "message": "frase corta en español de tú",
  "name": "nombre corto de la prenda",
  "step": "arriba"|"abajo"|"calzado"|"extras",
  "subtype": "Playera|Camisa|Suéter|Hoodie|Pantalón|Jeans|Shorts|Jogger|Tenis|Zapatos|Chanclas|Botas|Chamarra|Gorra|Bolso|Reloj|Otro",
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
  "notes": "1-2 frases: cómo encaja con teoría del color, proporciones, texturas, capas, punto focal, coherencia, clima, ocasión y versatilidad"
}

Reglas:
- accepted=true solo si se ve claramente UNA prenda o un par de calzado / un accesorio de moda.
- accepted=false si es comida, paisaje, selfie sin prenda clara, varias prendas sueltas sin foco, o no es ropa.
- lightOk=false si la foto está muy oscura, quemada, con color irreconocible o sombra extrema. En ese caso accepted puede ser true pero message pide repetir foto.
- step: arriba=torso/parte de arriba; abajo=pantalón/parte de abajo; calzado; extras=chamarra/gorra/bolso/reloj/etc.
- Usa los 10 criterios de moda solo para describir atributos útiles (color, proporciones/silueta, textura, capas, formalidad, clima, ocasión, versatilidad), no inventes datos que no se vean.
- message si accepted=false empieza con "Esta no."
- message si lightOk=false pide otra foto.
- Todo el texto en español.`;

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
    const step = asStep(parsed.step);
    if (!step) {
      return { accepted: false, lightOk: true, message: REJECTED };
    }
    return {
      accepted: true,
      lightOk: true,
      message: cleanMessage(String(parsed.message ?? ""), "Prenda lista."),
      name: String(parsed.name ?? "").trim() || "Prenda",
      step,
      subtype: String(parsed.subtype ?? "Otro").trim() || "Otro",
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

async function scanWithGemini(imageBase64: string, mimeType: string): Promise<GarmentScanResult> {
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
              { text: PROMPT },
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
            { type: "text", text: PROMPT },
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

async function scanWithGroq(imageBase64: string, mimeType: string): Promise<GarmentScanResult> {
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
  });
}

async function scanWithOpenRouter(imageBase64: string, mimeType: string): Promise<GarmentScanResult> {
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
    headers: {
      "HTTP-Referer": process.env.OPENROUTER_SITE_URL || "http://localhost:3000",
      "X-Title": process.env.OPENROUTER_APP_NAME || "DOVANE",
    },
  });
}

export async function scanGarment(imageBase64: string, mimeType: string): Promise<GarmentScanResult> {
  const providers = visionOrder();
  const errors: string[] = [];

  for (const provider of providers) {
    try {
      if (provider === "gemini") return await scanWithGemini(imageBase64, mimeType);
      if (provider === "groq") return await scanWithGroq(imageBase64, mimeType);
      return await scanWithOpenRouter(imageBase64, mimeType);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "sin detalle";
      console.error(`Escaneo ${provider}:`, detail);
      errors.push(`${provider}: ${detail}`);
    }
  }

  console.error("Escaneo sin proveedores:", errors.join(" | "));
  throw new Error("No se pudo analizar la prenda. Inténtalo otra vez.");
}
