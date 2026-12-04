import AsyncStorage from "@react-native-async-storage/async-storage";
import { pullUserData, pushUserData } from "../auth/sync";

const KEY = "dovane.visitedProducts";

export type VisitedProduct = {
  id: string;
  name: string;
  priceLabel: string;
  imageUri: string;
  store?: string;
  productUrl?: string;
  visitedAt: string;
};

export async function readVisitedProducts(): Promise<VisitedProduct[]> {
  const remote = await pullUserData<VisitedProduct[]>("visitedProducts");
  if (Array.isArray(remote) && remote.length) {
    await AsyncStorage.setItem(KEY, JSON.stringify(remote));
    return remote;
  }
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as VisitedProduct[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Registra una visita (compras / recomendaciones). Más reciente primero. */
export async function trackProductVisit(
  product: Omit<VisitedProduct, "visitedAt">,
) {
  const list = await readVisitedProducts();
  const next: VisitedProduct = {
    ...product,
    visitedAt: new Date().toISOString(),
  };
  const filtered = list.filter((entry) => entry.id !== product.id);
  const saved = [next, ...filtered].slice(0, 80);
  await AsyncStorage.setItem(KEY, JSON.stringify(saved));
  void pushUserData("visitedProducts", saved);
}
