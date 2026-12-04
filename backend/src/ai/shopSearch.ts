import { fetchGoogleShopping } from "../shop/serpapiShopping.js";
import { completeJsonText } from "./textProviders.js";

export type ShopProduct = {
  id: string;
  name: string;
  priceLabel: string;
  store: string;
  imageUri: string;
  productUrl: string;
  match: "exact" | "similar";
};

export type ShopSearchResult = {
  reply: string;
  products: ShopProduct[];
};

type QueryPlan = {
  reply: string;
  primaryQuery: string;
  similarQuery: string;
};

const PLAN_PROMPT = `Eres VANE, stylist de compras de DOVANE. Responde SOLO JSON.
Vas a armar consultas de Google Shopping (ropa real en México).

Criterios de estilo:
color, proporciones, texturas, layering, puntos focales, coherencia, clima, cuerpo/tallas, ocasión, versatilidad y visitas del usuario.

Devuelve exactamente:
{"reply":"1-2 frases en español","primaryQuery":"consulta corta de Google Shopping","similarQuery":"consulta corta alternativa/similar"}

Reglas de queries:
- En español o términos de moda claros (ej. "chamarra bomber negra hombre", "tenis blancos minimalistas").
- Específicas de prenda, no marcas inventadas obligatorias.
- primaryQuery = lo más cercano al pedido / recomendación principal.
- similarQuery = alternativas que también cumplen el vibe.
- Nada de URLs ni listas de productos aquí: solo las dos queries y reply.`;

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
      ? parsed.primaryQuery.trim().slice(0, 120)
      : fallbackPrimary;
  const similarQuery =
    typeof parsed.similarQuery === "string" && parsed.similarQuery.trim()
      ? parsed.similarQuery.trim().slice(0, 120)
      : `${primaryQuery} similar`;

  return {
    reply:
      typeof parsed.reply === "string" && parsed.reply.trim()
        ? parsed.reply.trim().slice(0, 280)
        : "Estas son prendas reales encontradas en tiendas.",
    primaryQuery,
    similarQuery,
  };
}

async function planQueries(input: {
  mode: "recommend" | "search";
  query?: string;
  profile?: {
    name?: string;
    heightCm?: number;
    weightKg?: number;
    topSize?: string;
    pantsSize?: string;
    shoeSize?: string;
  };
  visited?: { name: string; priceLabel?: string }[];
}): Promise<QueryPlan> {
  const fallbackPrimary =
    input.mode === "search"
      ? input.query?.trim() || "ropa moda"
      : input.visited?.[0]?.name
        ? `${input.visited[0].name} ropa similar`
        : "outfit casual minimalista hombre mujer";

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

  const visitedLines =
    input.visited && input.visited.length
      ? input.visited.map((item) => `- ${item.name}${item.priceLabel ? ` (${item.priceLabel})` : ""}`).join("\n")
      : "Sin visitas aún.";

  const prompt = `${PLAN_PROMPT}

MODO: ${input.mode}
PEDIDO: ${input.mode === "search" ? input.query?.trim() || "(vacío)" : "Recomienda según estilo y visitas"}

PERFIL:
${profileLines || "Sin métricas."}

VISITAS:
${visitedLines}`;

  try {
    const text = await completeJsonText(prompt);
    return parsePlan(text, fallbackPrimary);
  } catch {
    return {
      reply: "Busqué prendas reales en tiendas según lo que pediste.",
      primaryQuery: fallbackPrimary,
      similarQuery: `${fallbackPrimary} alternativa`,
    };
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

/** Plan con IA + resultados reales de Google Shopping (foto, precio y link de tienda). */
export async function searchShopProducts(input: {
  mode: "recommend" | "search";
  query?: string;
  profile?: {
    name?: string;
    heightCm?: number;
    weightKg?: number;
    topSize?: string;
    pantsSize?: string;
    shoeSize?: string;
  };
  visited?: { name: string; priceLabel?: string }[];
}): Promise<ShopSearchResult> {
  const plan = await planQueries(input);

  const [exact, similar] = await Promise.all([
    fetchGoogleShopping({ query: plan.primaryQuery, match: "exact", limit: 5 }),
    fetchGoogleShopping({ query: plan.similarQuery, match: "similar", limit: 5 }),
  ]);

  const products = dedupeProducts([...exact, ...similar]);
  if (!products.length) {
    throw new Error("No se encontraron prendas reales para esa búsqueda. Prueba con otras palabras.");
  }

  return {
    reply: plan.reply,
    products,
  };
}
