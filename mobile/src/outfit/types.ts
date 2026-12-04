export type GarmentCategory =
  | "camiseta"
  | "pantalon"
  | "calzado"
  | "chaqueta"
  | "accesorios";

export type OutfitPiece = {
  id: string;
  category: GarmentCategory;
  label: string;
  /** PNG con fondo transparente (Cloudinary / armario). */
  imageUri?: string;
  /** Color de relleno cuando aún no hay foto. */
  tone?: string;
};

export type RecommendedOutfit = {
  id: string;
  title: string;
  subtitle: string;
  pieces: OutfitPiece[];
};

export const GARMENT_LABELS: Record<GarmentCategory, string> = {
  camiseta: "Camiseta",
  pantalon: "Pantalón",
  calzado: "Calzado",
  chaqueta: "Chaqueta",
  accesorios: "Accesorios",
};
