import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "dovane.shopFilters.local";

export type ShopSort = "relevance" | "price_asc" | "price_desc";
export type ShopCondition = "any" | "new";

/** Filtros solo locales (dispositivo). No se suben a la BD de perfil. */
export type ShopFilters = {
  maxBudgetMxn: number | null;
  sort: ShopSort;
  condition: ShopCondition;
  useMySizes: boolean;
};

export const DEFAULT_SHOP_FILTERS: ShopFilters = {
  maxBudgetMxn: null,
  sort: "relevance",
  condition: "any",
  useMySizes: true,
};

export const BUDGET_CHIPS = [800, 1500, 3000, 5000, 10000] as const;

export async function readLocalShopFilters(): Promise<ShopFilters> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SHOP_FILTERS };
    const parsed = JSON.parse(raw) as Partial<ShopFilters>;
    return {
      maxBudgetMxn:
        typeof parsed.maxBudgetMxn === "number" && parsed.maxBudgetMxn > 0
          ? Math.round(parsed.maxBudgetMxn)
          : null,
      sort:
        parsed.sort === "price_asc" || parsed.sort === "price_desc" || parsed.sort === "relevance"
          ? parsed.sort
          : "relevance",
      condition: parsed.condition === "new" ? "new" : "any",
      useMySizes: parsed.useMySizes !== false,
    };
  } catch {
    return { ...DEFAULT_SHOP_FILTERS };
  }
}

export async function writeLocalShopFilters(filters: ShopFilters) {
  await AsyncStorage.setItem(KEY, JSON.stringify(filters));
}

export function countActiveShopFilters(filters: ShopFilters) {
  let n = 0;
  if (filters.maxBudgetMxn != null) n += 1;
  if (filters.sort !== "relevance") n += 1;
  if (filters.condition !== "any") n += 1;
  if (!filters.useMySizes) n += 1;
  return n;
}
