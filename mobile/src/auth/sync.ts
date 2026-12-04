import { readSession } from "./session";

const baseUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export type SyncKind =
  | "wardrobe"
  | "stylePhotos"
  | "savedOutfits"
  | "visitedProducts"
  | "profileExtra";

async function currentEmail() {
  const session = await readSession();
  const email = session?.email?.trim().toLowerCase();
  return email && email.includes("@") ? email : null;
}

export async function pushUserData(kind: SyncKind, payload: unknown) {
  const email = await currentEmail();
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

export async function pullUserData<T>(kind: SyncKind): Promise<T | null> {
  const email = await currentEmail();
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
