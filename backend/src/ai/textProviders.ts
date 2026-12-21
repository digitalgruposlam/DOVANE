type Provider = "gemini" | "groq" | "openrouter";

type JsonTextOptions = {
  temperature?: number;
  topP?: number;
  responseSchema?: Record<string, unknown>;
};

function textOrder(): Provider[] {
  const raw = process.env.AI_TEXT_ORDER ?? "groq,gemini,openrouter";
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

async function textWithGemini(prompt: string, options: JsonTextOptions): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite";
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
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: options.temperature ?? 0.55,
          ...(options.topP !== undefined ? { topP: options.topP } : {}),
          responseMimeType: "application/json",
          ...(options.responseSchema ? { responseSchema: options.responseSchema } : {}),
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
  return payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
}

async function textWithOpenAiCompatible(input: {
  url: string;
  apiKey: string;
  model: string;
  prompt: string;
  label: string;
  headers?: Record<string, string>;
  options: JsonTextOptions;
}): Promise<string> {
  const response = await fetch(input.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.apiKey}`,
      ...input.headers,
    },
    body: JSON.stringify({
      model: input.model,
      temperature: input.options.temperature ?? 0.55,
      ...(input.options.topP !== undefined ? { top_p: input.options.topP } : {}),
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: input.prompt }],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${input.label} ${response.status}: ${body.slice(0, 200)}`);
  }

  const payload = (await response.json()) as {
    choices?: { message?: { content?: string | { type?: string; text?: string }[] } }[];
  };
  return extractOpenAiText(payload);
}

export async function completeJsonText(prompt: string, options: JsonTextOptions = {}): Promise<string> {
  const providers = textOrder();
  const errors: string[] = [];

  for (const provider of providers) {
    try {
      if (provider === "gemini") return await textWithGemini(prompt, options);
      if (provider === "groq") {
        const apiKey = process.env.GROQ_API_KEY;
        const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
        if (!apiKey) throw new Error("Sin Groq");
        return await textWithOpenAiCompatible({
          url: "https://api.groq.com/openai/v1/chat/completions",
          apiKey,
          model,
          prompt,
          label: "Groq",
          options,
        });
      }
      const apiKey = process.env.OPENROUTER_API_KEY;
      const model = process.env.OPENROUTER_TEXT_MODEL || process.env.OPENROUTER_MODEL || "openrouter/free";
      if (!apiKey) throw new Error("Sin OpenRouter");
      return await textWithOpenAiCompatible({
        url: "https://openrouter.ai/api/v1/chat/completions",
        apiKey,
        model,
        prompt,
        label: "OpenRouter",
        options,
        headers: {
          "HTTP-Referer": process.env.OPENROUTER_SITE_URL || "http://localhost:3000",
          "X-Title": process.env.OPENROUTER_APP_NAME || "DOVANE",
        },
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "sin detalle";
      console.error(`Texto ${provider}:`, detail);
      errors.push(`${provider}: ${detail}`);
    }
  }

  console.error("Texto sin proveedores:", errors.join(" | "));
  throw new Error("VANE no pudo pensar el look. Inténtalo otra vez.");
}
