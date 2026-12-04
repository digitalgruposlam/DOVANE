import type { ShopProduct } from "../ai/shopSearch.js";

type SerpShoppingItem = {
  product_id?: string;
  title?: string;
  price?: string;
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
    const name = String(item.title ?? "").trim();
    const imageUri = pickImage(item);
    const productUrl = pickLink(item);
    if (!name || !imageUri || !productUrl) continue;
    out.push({
      id: String(item.product_id ?? `serp-${match}-${index}-${Date.now()}`),
      name: name.slice(0, 90),
      priceLabel: String(item.price ?? "Ver precio").slice(0, 40),
      store: String(item.source ?? "Tienda").slice(0, 40),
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
    throw new Error(
      "Falta SERPAPI_API_KEY. Crea una gratis en https://serpapi.com y pégala en backend/.env",
    );
  }

  const params = new URLSearchParams({
    engine: "google_shopping",
    q: input.query,
    hl: process.env.SHOPPING_HL ?? "es",
    gl: process.env.SHOPPING_GL ?? "mx",
    api_key: apiKey,
  });

  const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`SerpAPI ${response.status}: ${body.slice(0, 180)}`);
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
