export type OutfitSlotRole = "arriba" | "abajo" | "calzado" | "extra";

export type ShopProduct = {
  id: string;
  name: string;
  priceLabel: string;
  store: string;
  imageUri: string;
  productUrl: string;
  match: "exact" | "similar";
  slot?: OutfitSlotRole;
  slotLabel?: string;
};
