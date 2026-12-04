type Review = { accepted: boolean; message: string };
type Provider = "gemini" | "groq" | "openrouter";

const REJECTED = "Esta no. Tiene que ser un outfit.";
const PROMPT = `Miras una foto para una app de estilo. Responde solo JSON con esta forma: {"accepted":true|false,"message":"una frase"}.
accepted es true solo si se ve un outfit: una persona vestida, un conjunto de ropa o prendas combinadas con intención de estilo.
accepted es false si es comida, paisaje, mascota, meme, captura, selfie sin ropa visible, un objeto suelto o algo que no sea vestir.
Si es false, message debe ser directo, en español de tú, una sola frase, empezando por "Esta no."
Si es true, message es "Esta sí."`;

function visionOrder(): Provider[] {
  const raw = process.env.AI_VISION_ORDER ?? "gemini,groq,openrouter";
  return raw
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter((part): part is Provider => part === "gemini" || part === "groq" || part === "openrouter");
}

function parseReview(text: string): Review {
  try {
    const parsed = JSON.parse(text) as Partial<Review>;
    if (parsed.accepted === true) return { accepted: true, message: "Esta sí." };
    return { accepted: false, message: cleanRejection(parsed.message) };
  } catch {
    const lower = text.toLowerCase();
    if (lower.includes("accepted\":true") || lower.includes('"accepted": true')) {
      return { accepted: true, message: "Esta sí." };
    }
    return { accepted: false, message: REJECTED };
  }
}

function cleanRejection(message: string | undefined) {
  const trimmed = message?.replace(/\s+/g, " ").trim();
  if (!trimmed) return REJECTED;
  return trimmed.length > 140 ? `${trimmed.slice(0, 137)}…` : trimmed;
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

async function reviewWithGemini(imageBase64: string, mimeType: string): Promise<Review> {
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
  return parseReview(text);
}

async function reviewWithOpenAiCompatible(input: {
  url: string;
  apiKey: string;
  model: string;
  imageBase64: string;
  mimeType: string;
  headers?: Record<string, string>;
  label: string;
}): Promise<Review> {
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
  return parseReview(extractOpenAiText(payload));
}

async function reviewWithGroq(imageBase64: string, mimeType: string): Promise<Review> {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b";
  if (!apiKey) throw new Error("Sin Groq");

  return reviewWithOpenAiCompatible({
    url: "https://api.groq.com/openai/v1/chat/completions",
    apiKey,
    model,
    imageBase64,
    mimeType,
    label: "Groq",
  });
}

async function reviewWithOpenRouter(imageBase64: string, mimeType: string): Promise<Review> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_VISION_MODEL || "nvidia/nemotron-3.5-super-vl:free";
  if (!apiKey) throw new Error("Sin OpenRouter");

  return reviewWithOpenAiCompatible({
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

export async function reviewOutfit(imageBase64: string, mimeType: string): Promise<Review> {
  const providers = visionOrder();
  const errors: string[] = [];

  for (const provider of providers) {
    try {
      if (provider === "gemini") return await reviewWithGemini(imageBase64, mimeType);
      if (provider === "groq") return await reviewWithGroq(imageBase64, mimeType);
      return await reviewWithOpenRouter(imageBase64, mimeType);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "sin detalle";
      console.error(`Visión ${provider}:`, detail);
      errors.push(`${provider}: ${detail}`);
    }
  }

  console.error("Visión sin proveedores:", errors.join(" | "));
  throw new Error("No se pudo revisar la foto. Inténtalo otra vez.");
}
