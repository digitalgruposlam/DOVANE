import { RecommendedOutfit } from "./types";

/** Outfit demo hasta que el armario tenga fotos reales (PNG transparente). */
export const DEMO_RECOMMENDED_OUTFIT: RecommendedOutfit = {
  id: "demo-today",
  title: "Look del día",
  subtitle: "Composición lista · clima suave",
  pieces: [
    {
      id: "j1",
      category: "chaqueta",
      label: "Bomber negra",
      tone: "#3A3A3C",
    },
    {
      id: "t1",
      category: "camiseta",
      label: "Tee ivory",
      tone: "#E8E4DC",
    },
    {
      id: "p1",
      category: "pantalon",
      label: "Denim lavado",
      tone: "#5B6E8C",
    },
    {
      id: "s1",
      category: "calzado",
      label: "Sneaker blanca",
      tone: "#F2F2F7",
    },
    {
      id: "a1",
      category: "accesorios",
      label: "Reloj plata",
      tone: "#C7C7CC",
    },
  ],
};
