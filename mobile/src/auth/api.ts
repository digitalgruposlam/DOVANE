const baseUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

type ErrorBody = { message?: string };

async function request<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("No hay conexión con DOVANE. Revisa que la API esté abierta.");
  }

  const data = (await response.json().catch(() => ({}))) as T & ErrorBody;
  if (!response.ok) {
    throw new Error(data.message || "No se pudo completar.");
  }
  return data;
}

export function startEmailSignUp(input: {
  name: string;
  birthDate: string;
  email: string;
  password: string;
}) {
  return request<{ ok: true }>("/auth/email/start", input);
}

export function verifyEmailCode(input: { email: string; code: string }) {
  return request<{ ok: true; name: string; birthDate?: string }>("/auth/email/verify", input);
}

export function resendEmailCode(email: string) {
  return request<{ ok: true }>("/auth/email/resend", { email });
}

export type ApiProfile = {
  ok: true;
  name: string;
  email: string;
  birthDate?: string;
  phone?: string | null;
  avatarUri?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  topSize?: string | null;
  pantsSize?: string | null;
  shoeSize?: string | null;
  tokens?: number;
  onboarded?: boolean;
  provider?: string;
};

export function loginWithEmail(input: { email: string; password: string }) {
  return request<ApiProfile>("/auth/email/login", input);
}

export function loginWithGoogle(input: { idToken: string; birthDate?: string }) {
  return request<ApiProfile>("/auth/google", input);
}

export function saveUserProfile(input: {
  email: string;
  name?: string;
  birthDate?: string;
  phone?: string | null;
  avatarUri?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  topSize?: string | null;
  pantsSize?: string | null;
  shoeSize?: string | null;
  tokens?: number;
  onboarded?: boolean;
}) {
  return request<ApiProfile>("/profile/save", input);
}

export function getUserProfile(email: string) {
  return request<ApiProfile>("/profile/get", { email });
}

export function uploadImage(input: {
  imageBase64: string;
  mimeType?: string;
  folder?: string;
}) {
  return request<{ ok: true; url: string; publicId: string }>("/upload/image", input);
}

export function updateProfile(input: { email: string; name?: string; birthDate?: string }) {
  return request<{ ok: true; name: string; birthDate: string }>("/auth/profile/update", input);
}

export function startEmailChange(input: {
  currentEmail: string;
  newEmail: string;
  password: string;
}) {
  return request<{ ok: true }>("/auth/email/change/start", input);
}

export function confirmEmailChange(input: { newEmail: string; code: string }) {
  return request<{ ok: true; name: string; email: string; birthDate: string }>(
    "/auth/email/change/confirm",
    input,
  );
}

export function clearAccountData(input: { email: string; password: string }) {
  return request<{ ok: true }>("/auth/account/clear-data", input);
}

export function changePassword(input: {
  email: string;
  currentPassword: string;
  newPassword: string;
}) {
  return request<{ ok: true }>("/auth/password/change", input);
}

export function pushData(input: {
  email: string;
  kind: "wardrobe" | "stylePhotos" | "savedOutfits" | "visitedProducts" | "profileExtra";
  payload: unknown;
}) {
  return request<{ ok: true }>("/data/push", input);
}

export function pullData(input: {
  email: string;
  kind: "wardrobe" | "stylePhotos" | "savedOutfits" | "visitedProducts" | "profileExtra" | "all";
}) {
  return request<{ ok: true; payload?: unknown; data?: Record<string, unknown> }>("/data/pull", input);
}

export function startAccountDelete(input: { email: string }) {
  return request<{ ok: true }>("/auth/account/delete/start", input);
}

export function confirmAccountDelete(input: { email: string; code: string }) {
  return request<{ ok: true }>("/auth/account/delete/confirm", input);
}

export function reviewOutfitPhoto(input: { imageBase64: string; mimeType: string }) {
  return request<{ accepted: boolean; message: string }>("/ai/outfit-review", input);
}

export function analyzeGarmentPhoto(input: { imageBase64: string; mimeType: string }) {
  return request<{
    accepted: boolean;
    lightOk: boolean;
    message: string;
    name?: string;
    step?: "arriba" | "abajo" | "calzado" | "extras";
    subtype?: string;
    colorPrimary?: string;
    colorSecondary?: string;
    colorTemperature?: "warm" | "cool" | "neutral";
    material?: string;
    texture?: string;
    silhouette?: string;
    fit?: string;
    formality?: string;
    climate?: string;
    layerRole?: string;
    notes?: string;
  }>("/ai/garment-scan", input);
}

export function askVaneOutfit(input: {
  message: string;
  wardrobe: { id: string; name: string; step: string; subtype: string }[];
  profile?: {
    name?: string;
    heightCm?: number;
    weightKg?: number;
    topSize?: string;
    pantsSize?: string;
    shoeSize?: string;
  };
}) {
  return request<{
    reply: string;
    itemIds: string[];
    score: number;
    reasons: string[];
  }>("/ai/vane-outfit", input);
}

export function askShopSearch(input: {
  mode: "recommend" | "search";
  query?: string;
  profile?: {
    name?: string;
    heightCm?: number;
    weightKg?: number;
    topSize?: string;
    pantsSize?: string;
    shoeSize?: string;
  };
  visited?: { name: string; priceLabel?: string }[];
}) {
  return request<{
    reply: string;
    products: {
      id: string;
      name: string;
      priceLabel: string;
      store: string;
      imageUri: string;
      productUrl: string;
      match: "exact" | "similar";
    }[];
  }>("/ai/shop-search", input);
}
