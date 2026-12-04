/** Criterios oficiales con los que VANE arma y puntúa outfits. */
export const FASHION_CRITERIA = [
  "Teoría del color",
  "Proporciones y siluetas",
  "Texturas",
  "Capas (layering)",
  "Puntos focales",
  "Coherencia estética",
  "Adecuación climática",
  "Cuerpo y colorimetría del usuario",
  "Adecuación a la ocasión",
  "Versatilidad",
] as const;

export const FASHION_SCORE_WEIGHTS = {
  color: 0.2,
  proportions: 0.2,
  coherence: 0.2,
  occasion: 0.15,
  texture: 0.1,
  versatility: 0.1,
  climate: 0.05,
} as const;
