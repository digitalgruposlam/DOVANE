import type { ShopFilters } from "./shopFilters";
import type { ShopProduct } from "./types";

type ShopMode = "idle" | "recommend" | "search" | "outfit" | "visual";

/** Estado en memoria de Compras: sobrevive al salir/entrar de la pantalla. */
export type ShopSessionCache = {
  mode: ShopMode;
  query: string;
  reply: string;
  products: ShopProduct[];
  error: string;
  photoUri: string | null;
  filters: ShopFilters | null;
};

let cache: ShopSessionCache | null = null;

export function readShopSessionCache(): ShopSessionCache | null {
  return cache ? { ...cache, products: [...cache.products] } : null;
}

export function writeShopSessionCache(next: ShopSessionCache) {
  cache = {
    ...next,
    products: [...next.products],
  };
}

export function clearShopSessionCache() {
  cache = null;
}
