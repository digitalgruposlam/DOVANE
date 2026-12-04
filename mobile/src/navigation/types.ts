import { WardrobeItem } from "../outfit/wardrobe";

export type SignUpMethod = "email" | "google";

export type RootStackParamList = {
  Welcome: undefined;
  SignIn: undefined;
  SignUpMethod: undefined;
  SignUpForm: { method: SignUpMethod };
  VerifyCode: { name: string; email: string; birthDate: string };
  StylePhotos: { name: string; mode?: "onboarding" | "settings" };
  ProfilePhoto: { name: string };
  BodyMetrics: { name?: string };
  Home: { name?: string; flashMessage?: string } | undefined;
  Closet: undefined;
  AddGarment: undefined;
  Settings: undefined;
  CreateOutfit: { builtItems?: WardrobeItem[] } | undefined;
  ManualOutfitBuilder: undefined;
  MyOutfits: undefined;
  Planner: undefined;
  Shop: { mode?: "recommend" | "search" } | undefined;
  RecentlyViewed: undefined;
  SavedShopProduct: {
    id: string;
    name: string;
    priceLabel: string;
    imageUri: string;
    store?: string;
    productUrl?: string;
  };
  Profile: undefined;
  TermsPrivacy: undefined;
};
