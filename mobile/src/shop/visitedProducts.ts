import { pullUserData, pushUserData } from "../auth/sync";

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
  return Array.isArray(remote) ? remote : [];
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
  const ok = await pushUserData("visitedProducts", saved);
  if (!ok) {
    throw new Error("No se pudo guardar la visita en la nube.");
  }
}
