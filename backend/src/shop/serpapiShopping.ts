import type { ShopProduct } from "../ai/shopSearch.js";
import { friendlyShoppingError, sanitizeProductTitle } from "./productSanitize.js";
import { sanitizeStoreName } from "./productRelevance.js";

type SerpShoppingItem = {
  product_id?: string;
  title?: string;
  price?: string;
  extracted_price?: number;
  source?: string;
  link?: string;
  product_link?: string;
  thumbnail?: string;
  thumbnails?: string[];
  serpapi_thumbnail?: string;
};

function pickImage(item: SerpShoppingItem) {
  const hi = item.thumbnails?.find((uri) => typeof uri === "string" && uri.startsWith("http"));
  if (hi) return hi;
  if (item.thumbnail?.startsWith("http")) return item.thumbnail;
  if (item.serpapi_thumbnail?.startsWith("http")) return item.serpapi_thumbnail;
  return "";
}

function pickLink(item: SerpShoppingItem) {
  if (item.link?.startsWith("http")) return item.link;
  if (item.product_link?.startsWith("http")) return item.product_link;
  return "";
}

function mapItems(
  items: SerpShoppingItem[],
  match: "exact" | "similar",
  limit: number,
): ShopProduct[] {
  const out: ShopProduct[] = [];
  for (const [index, item] of items.entries()) {
    const name = sanitizeProductTitle(String(item.title ?? ""));
    const imageUri = pickImage(item);
    const productUrl = pickLink(item);
    if (!name || !imageUri || !productUrl) continue;
    const priceLabel =
      typeof item.price === "string" && item.price.trim()
        ? item.price.trim().slice(0, 40)
        : typeof item.extracted_price === "number"
          ? `$${item.extracted_price}`
          : "Ver precio";
    out.push({
      id: String(item.product_id ?? `serp-${match}-${index}`).slice(0, 80),
      name,
      priceLabel,
      store: sanitizeStoreName(String(item.source ?? "Tienda")),
      imageUri,
      productUrl,
      match,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Búsqueda real en Google Shopping vía SerpAPI. */
export async function fetchGoogleShopping(input: {
  query: string;
  match: "exact" | "similar";
  limit?: number;
}): Promise<ShopProduct[]> {
  const apiKey = process.env.SERPAPI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Falta SERPAPI_API_KEY");
  }

  const q = String(input.query ?? "").trim().slice(0, 120);
  if (q.length < 2) return [];

  const params = new URLSearchParams({
    engine: "google_shopping",
    q,
    hl: process.env.SHOPPING_HL ?? "es",
    gl: process.env.SHOPPING_GL ?? "mx",
    api_key: apiKey,
  });

  const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    // No filtrar el body crudo al cliente: el controller/servicio lo traduce.
    throw new Error(`SerpAPI ${response.status}`);
  }

  const payload = (await response.json()) as {
    shopping_results?: SerpShoppingItem[];
    error?: string;
  };

  if (payload.error) {
    throw new Error(payload.error);
  }

  return mapItems(payload.shopping_results ?? [], input.match, input.limit ?? 5);
}

export { friendlyShoppingError };
