export type ShopProduct = {
  id: string;
  name: string;
  priceLabel: string;
  store: string;
  imageUri: string;
  productUrl: string;
  match: "exact" | "similar";
};
