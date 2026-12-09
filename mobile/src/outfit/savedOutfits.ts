import { pullUserData, pushUserData } from "../auth/sync";
import { WardrobeItem } from "./wardrobe";

export type SavedOutfit = {
  id: string;
  title: string;
  createdAt: string;
  source: "manual" | "vane";
  items: WardrobeItem[];
  plannedDate?: string;
  plannedLabel?: string;
};

async function writeSavedOutfits(list: SavedOutfit[]) {
  const ok = await pushUserData("savedOutfits", list);
  if (!ok) {
    throw new Error("No se pudieron guardar tus outfits en la nube.");
  }
}

export async function readSavedOutfits(): Promise<SavedOutfit[]> {
  const remote = await pullUserData<SavedOutfit[]>("savedOutfits");
  return Array.isArray(remote) ? remote : [];
}

export async function saveOutfit(input: {
  items: WardrobeItem[];
  source: "manual" | "vane";
  title?: string;
}): Promise<SavedOutfit> {
  const list = await readSavedOutfits();
  const entry: SavedOutfit = {
    id: `look-${Date.now()}`,
    title: input.title ?? (input.source === "vane" ? "Look VANE" : "Look manual"),
    createdAt: new Date().toISOString(),
    source: input.source,
    items: input.items,
  };
  await writeSavedOutfits([entry, ...list]);
  return entry;
}

export async function planSavedOutfit(input: {
  id: string;
  plannedDate: string;
  plannedLabel: string;
}): Promise<void> {
  const list = await readSavedOutfits();
  const next = list.map((entry) =>
    entry.id === input.id
      ? { ...entry, plannedDate: input.plannedDate, plannedLabel: input.plannedLabel }
      : entry,
  );
  await writeSavedOutfits(next);
}

export async function clearOutfitPlan(id: string): Promise<void> {
  const list = await readSavedOutfits();
  const next = list.map((entry) =>
    entry.id === id
      ? { ...entry, plannedDate: undefined, plannedLabel: undefined }
      : entry,
  );
  await writeSavedOutfits(next);
}

function todayKey(from = new Date()) {
  const y = from.getFullYear();
  const m = String(from.getMonth() + 1).padStart(2, "0");
  const d = String(from.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** El look asignado a la fecha de hoy, si existe. */
export async function readTodayPlannedOutfit(): Promise<SavedOutfit | null> {
  const list = await readSavedOutfits();
  const today = todayKey();
  const matches = list.filter((entry) => entry.plannedDate === today);
  if (!matches.length) return null;
  return matches.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

/** Outfits con día asignado: del próximo al más lejano; los pasados al final. */
export async function readPlannedOutfits(): Promise<SavedOutfit[]> {
  const list = await readSavedOutfits();
  const planned = list.filter((entry) => Boolean(entry.plannedDate));
  const today = todayKey();
  const upcoming = planned
    .filter((entry) => (entry.plannedDate as string) >= today)
    .sort((a, b) => String(a.plannedDate).localeCompare(String(b.plannedDate)));
  const past = planned
    .filter((entry) => (entry.plannedDate as string) < today)
    .sort((a, b) => String(b.plannedDate).localeCompare(String(a.plannedDate)));
  return [...upcoming, ...past];
}
