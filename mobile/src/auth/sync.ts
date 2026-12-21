import { readSession } from "./session";

const baseUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export type SyncKind =
  | "wardrobe"
  | "stylePhotos"
  | "savedOutfits"
  | "visitedProducts"
  | "profileExtra";

async function currentEmail(expectedEmail?: string) {
  const session = await readSession();
  const email = session?.email?.trim().toLowerCase();
  if (expectedEmail && email !== expectedEmail) {
    throw new Error("La sesión cambió durante la operación.");
  }
  return email && email.includes("@") ? email : null;
}

export async function pushUserData(kind: SyncKind, payload: unknown, expectedEmail?: string) {
  const email = await currentEmail(expectedEmail);
  if (!email) return false;
  try {
    const response = await fetch(`${baseUrl}/data/push`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, kind, payload }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function pullUserData<T>(kind: SyncKind, expectedEmail?: string): Promise<T | null> {
  const email = await currentEmail(expectedEmail);
  if (!email) return null;
  try {
    const response = await fetch(`${baseUrl}/data/pull`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, kind }),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { payload?: T | null };
    return (data.payload as T) ?? null;
  } catch {
    return null;
  }
}
