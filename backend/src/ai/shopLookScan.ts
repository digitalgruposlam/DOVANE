type Provider = "gemini" | "groq" | "openrouter";

export type ShopLookGarment = {
  role: "arriba" | "abajo" | "calzado" | "extra";
  label: string;
  query: string;
  name: string;
  colorPrimary?: string;
  material?: string;
};

export type ShopLookScanResult = {
  accepted: boolean;
  lightOk: boolean;
  message: string;
  garments: ShopLookGarment[];
};

const REJECTED = "Esta no. Sube una foto de ropa, un outfit o un look (tipo Pinterest).";
const BAD_LIGHT = "La luz no alcanza. Prueba con otra imagen más clara.";

const PROMPT = `Eres la visión de DOVANE para COMPRAS. Analizas fotos de moda:
- Una sola prenda
- Outfit en persona
- Collages / looks de Pinterest / moodboards con VARIAS prendas

Responde SOLO JSON:
{
  "accepted": true|false,
  "lightOk": true|false,
  "message": "frase corta en español de tú",
  "garments": [
    {
      "role": "arriba|abajo|calzado|extra",
      "label": "título corto para UI",
      "name": "nombre corto de la pieza",
      "colorPrimary": "color en español",
      "material": "material aparente o vacío",
      "query": "3-7 keywords para Google Shopping en español"
    }
  ]
}

Reglas:
- accepted=true si hay al menos una prenda/calzado/accesorio de moda reconocible.
- accepted=false si no hay ropa (comida, paisaje, meme, etc.). message empieza con "Esta no."
- Si es un look completo o Pinterest, lista TODAS las prendas visibles relevantes (máx 6).
- Si es UNA sola prenda, garments tiene 1 ítem.
- role: arriba=torso; abajo=pantalón/falda; calzado; extra=chamarra/gorra/bufanda/etc. Bolso SOLO si se ve claro un bolso (no confundas gorra con bolso; no inventes cartera).
- query: keywords de catálogo (ej. "sueter cuello alto negro", "pantalon plisado marron", "gorra verde", "bolso beige"), SIN tallas ni "nuevo".
- OBLIGATORIO: el color real de la prenda debe ir en query Y en colorPrimary. Si es negra, pon "negro/negra" (nunca omitas el color).
- No confundas negro con blanco/beige/crema/naranja. Si la prenda es beige, query dice beige/crema (NO negra ni naranja).
- No inventes prendas que no se vean. Si hay gorra, query debe decir "gorra" (nunca "bolso/cartera/tote"). Combina color + tipo en query.
- Si el accesorio es bolso de hombro/bandolera, query="bolso …" (no "cartera" ni "clutch").
- Lista cada prenda con label distinto (ej. "Suéter negro", "Pantalón", "Gorra verde").
- lightOk=false si la imagen está demasiado oscura/borrosa para identificar.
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

function asRole(value: unknown): ShopLookGarment["role"] | null {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "arriba" || raw === "abajo" || raw === "calzado" || raw === "extra") return raw;
  return null;
}

function cleanMessage(message: string, fallback: string) {
  const trimmed = message.replace(/\s+/g, " ").trim();
  if (!trimmed) return fallback;
  return trimmed.length > 180 ? `${trimmed.slice(0, 177)}…` : trimmed;
}

function parseLookScan(text: string): ShopLookScanResult {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const accepted = parsed.accepted === true;
    const lightOk = parsed.lightOk !== false;
    if (!accepted) {
      return {
        accepted: false,
        lightOk,
        message: cleanMessage(String(parsed.message ?? ""), REJECTED),
        garments: [],
      };
    }

    const garments: ShopLookGarment[] = [];
    const rawList = Array.isArray(parsed.garments) ? parsed.garments : [];
    for (const item of rawList) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const role = asRole(row.role) ?? "extra";
      const query = String(row.query ?? "").trim().slice(0, 90);
      const name = String(row.name ?? "").trim().slice(0, 80);
      const label = String(row.label ?? name ?? role).trim().slice(0, 40);
      if (!query && !name) continue;
      const colorPrimary = String(row.colorPrimary ?? "").trim() || undefined;
      let finalQuery = (query || [name, colorPrimary].filter(Boolean).join(" ")).slice(0, 90);
      if (colorPrimary) {
        const foldedQ = finalQuery.toLowerCase();
        const foldedC = colorPrimary.toLowerCase();
        const colorToken = foldedC.split(/\s+/)[0];
        if (colorToken && !foldedQ.includes(colorToken)) {
          finalQuery = `${finalQuery} ${colorToken}`.replace(/\s+/g, " ").trim().slice(0, 90);
        }
      }
      garments.push({
        role,
        label: label || name || "Prenda",
        name: name || label || "Prenda",
        colorPrimary,
        material: String(row.material ?? "").trim() || undefined,
        query: finalQuery,
      });
      if (garments.length >= 6) break;
    }

    if (!garments.length) {
      return { accepted: false, lightOk: true, message: REJECTED, garments: [] };
    }

    if (!lightOk) {
      return {
        accepted: true,
        lightOk: false,
        message: cleanMessage(String(parsed.message ?? ""), BAD_LIGHT),
        garments,
      };
    }

    return {
      accepted: true,
      lightOk: true,
      message: cleanMessage(
        String(parsed.message ?? ""),
        garments.length > 1
          ? `Vi ${garments.length} prendas. Busco parecidas.`
          : "Prenda lista. Busco parecidas.",
      ),
      garments,
    };
  } catch {
    return { accepted: false, lightOk: true, message: REJECTED, garments: [] };
  }
}

async function scanWithGemini(imageBase64: string, mimeType: string): Promise<ShopLookScanResult> {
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
  return parseLookScan(text);
}

async function scanWithOpenAiCompatible(input: {
  url: string;
  apiKey: string;
  model: string;
  imageBase64: string;
  mimeType: string;
  headers?: Record<string, string>;
  label: string;
}): Promise<ShopLookScanResult> {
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
  return parseLookScan(extractOpenAiText(payload));
}

async function scanWithGroq(imageBase64: string, mimeType: string) {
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

async function scanWithOpenRouter(imageBase64: string, mimeType: string) {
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

export async function scanShopLook(
  imageBase64: string,
  mimeType: string,
): Promise<ShopLookScanResult> {
  const providers = visionOrder();
  const errors: string[] = [];

  for (const provider of providers) {
    try {
      if (provider === "gemini") return await scanWithGemini(imageBase64, mimeType);
      if (provider === "groq") return await scanWithGroq(imageBase64, mimeType);
      return await scanWithOpenRouter(imageBase64, mimeType);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "sin detalle";
      console.error(`Shop look scan ${provider}:`, detail);
      errors.push(`${provider}: ${detail}`);
    }
  }

  console.error("Shop look scan sin proveedores:", errors.join(" | "));
  throw new Error("No se pudo analizar la foto. Inténtalo otra vez.");
}
