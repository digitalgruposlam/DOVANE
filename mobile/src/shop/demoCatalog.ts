import { ShopProduct } from "./types";

/** Catálogo demo si la IA no responde. */
export const DEMO_SHOP_CATALOG: ShopProduct[] = [
  {
    id: "demo-1",
    name: "Camisa oxford blanca",
    priceLabel: "$799 MXN",
    store: "Zara",
    imageUri: "https://images.unsplash.com/photo-1596755094514-f87e34085b85?auto=format&fit=crop&w=600&q=80",
    productUrl: "https://www.zara.com/",
    match: "exact",
  },
  {
    id: "demo-2",
    name: "Jeans slim lavados",
    priceLabel: "$999 MXN",
    store: "H&M",
    imageUri: "https://images.unsplash.com/photo-1542272454315-7f6b6f660d2b?auto=format&fit=crop&w=600&q=80",
    productUrl: "https://www2.hm.com/",
    match: "exact",
  },
  {
    id: "demo-3",
    name: "Tenis blancos minimal",
    priceLabel: "$1,499 MXN",
    store: "Nike",
    imageUri: "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=600&q=80",
    productUrl: "https://www.nike.com/",
    match: "exact",
  },
  {
    id: "demo-4",
    name: "Blazer negro corto",
    priceLabel: "$1,299 MXN",
    store: "Zara",
    imageUri: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=80",
    productUrl: "https://www.zara.com/",
    match: "exact",
  },
  {
    id: "demo-5",
    name: "Bolso tote canvas",
    priceLabel: "$649 MXN",
    store: "Shein",
    imageUri: "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=600&q=80",
    productUrl: "https://www.shein.com/",
    match: "exact",
  },
  {
    id: "demo-6",
    name: "Playera oversized gris",
    priceLabel: "$349 MXN",
    store: "H&M",
    imageUri: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=80",
    productUrl: "https://www2.hm.com/",
    match: "similar",
  },
  {
    id: "demo-7",
    name: "Pantalón chino beige",
    priceLabel: "$899 MXN",
    store: "Zara",
    imageUri: "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=600&q=80",
    productUrl: "https://www.zara.com/",
    match: "similar",
  },
  {
    id: "demo-8",
    name: "Botas Chelsea negras",
    priceLabel: "$1,799 MXN",
    store: "Amazon",
    imageUri: "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&w=600&q=80",
    productUrl: "https://www.amazon.com.mx/",
    match: "similar",
  },
  {
    id: "demo-9",
    name: "Gorra baseball beige",
    priceLabel: "$299 MXN",
    store: "Shein",
    imageUri: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=600&q=80",
    productUrl: "https://www.shein.com/",
    match: "similar",
  },
  {
    id: "demo-10",
    name: "Hoodie arena",
    priceLabel: "$899 MXN",
    store: "Nike",
    imageUri: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80",
    productUrl: "https://www.nike.com/",
    match: "similar",
  },
];

export function demoShopResult(mode: "recommend" | "search", query?: string) {
  return {
    reply:
      mode === "search"
        ? `Busqué ideas cercanas a “${query?.trim() || "tu pedido"}”. Aquí van coincidencias y alternativas.`
        : "Según tu estilo y visitas, estas piezas te pueden servir.",
    products: DEMO_SHOP_CATALOG,
  };
}
