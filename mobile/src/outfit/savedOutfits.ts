import AsyncStorage from "@react-native-async-storage/async-storage";
import { pullUserData, pushUserData } from "../auth/sync";
import { WardrobeItem } from "./wardrobe";

const KEY = "dovane.savedOutfits";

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
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
  void pushUserData("savedOutfits", list);
}

export async function readSavedOutfits(): Promise<SavedOutfit[]> {
  const remote = await pullUserData<SavedOutfit[]>("savedOutfits");
  if (Array.isArray(remote) && remote.length) {
    await AsyncStorage.setItem(KEY, JSON.stringify(remote));
    return remote;
  }
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as SavedOutfit[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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

function todayKey(from = new Date()) {
  const y = from.getFullYear();
  const m = String(from.getMonth() + 1).padStart(2, "0");
  const d = String(from.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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
