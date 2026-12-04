import AsyncStorage from "@react-native-async-storage/async-storage";
import { pullUserData, pushUserData } from "../auth/sync";
import { WardrobeItem, WardrobeStep } from "./wardrobe";

const KEY = "dovane.userWardrobe";

export type GarmentAttributes = {
  colorPrimary: string;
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
};

export type StoredGarment = WardrobeItem & {
  size?: string;
  dirty: boolean;
  /** ISO date until which the garment is away / outside. */
  awayUntil?: string | null;
  attributes: GarmentAttributes;
  createdAt: string;
  updatedAt: string;
};

export async function readUserWardrobe(): Promise<StoredGarment[]> {
  const remote = await pullUserData<StoredGarment[]>("wardrobe");
  if (Array.isArray(remote) && remote.length) {
    const normalized = remote.map(normalizeGarment);
    await AsyncStorage.setItem(KEY, JSON.stringify(normalized));
    return normalized;
  }
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as StoredGarment[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeGarment);
  } catch {
    return [];
  }
}

async function writeUserWardrobe(items: StoredGarment[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(items));
  void pushUserData("wardrobe", items);
}

function normalizeGarment(item: StoredGarment): StoredGarment {
  return {
    ...item,
    dirty: Boolean(item.dirty),
    awayUntil: item.awayUntil || null,
    attributes: item.attributes ?? {
      colorPrimary: "desconocido",
    },
    createdAt: item.createdAt || new Date().toISOString(),
    updatedAt: item.updatedAt || item.createdAt || new Date().toISOString(),
  };
}

export function isGarmentAvailable(item: StoredGarment, now = Date.now()): boolean {
  if (item.dirty) return false;
  if (!item.awayUntil) return true;
  const until = Date.parse(item.awayUntil);
  if (Number.isNaN(until)) return true;
  return until <= now;
}

export function awayDaysLeft(item: StoredGarment, now = Date.now()): number {
  if (!item.awayUntil) return 0;
  const until = Date.parse(item.awayUntil);
  if (Number.isNaN(until) || until <= now) return 0;
  return Math.ceil((until - now) / (24 * 60 * 60 * 1000));
}

export async function addGarment(
  input: Omit<StoredGarment, "createdAt" | "updatedAt" | "dirty" | "awayUntil"> & {
    dirty?: boolean;
    awayUntil?: string | null;
  },
): Promise<StoredGarment> {
  const now = new Date().toISOString();
  const garment: StoredGarment = {
    ...input,
    dirty: Boolean(input.dirty),
    awayUntil: input.awayUntil ?? null,
    createdAt: now,
    updatedAt: now,
  };
  const list = await readUserWardrobe();
  await writeUserWardrobe([garment, ...list]);
  return garment;
}

export async function updateGarment(
  id: string,
  patch: Partial<Pick<StoredGarment, "name" | "size" | "dirty" | "awayUntil" | "subtype" | "step">>,
): Promise<StoredGarment | null> {
  const list = await readUserWardrobe();
  const index = list.findIndex((item) => item.id === id);
  if (index < 0) return null;
  const next: StoredGarment = {
    ...list[index],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  list[index] = next;
  await writeUserWardrobe(list);
  return next;
}

export async function deleteGarment(id: string): Promise<void> {
  const list = await readUserWardrobe();
  await writeUserWardrobe(list.filter((item) => item.id !== id));
}

export async function setGarmentAwayDays(id: string, days: number): Promise<StoredGarment | null> {
  if (days <= 0) {
    return updateGarment(id, { awayUntil: null });
  }
  const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  return updateGarment(id, { awayUntil: until });
}

/** Prendas listas para armar outfits (no sucias ni afuera). */
export async function readAvailableWardrobe(): Promise<WardrobeItem[]> {
  const list = await readUserWardrobe();
  return list.filter((item) => isGarmentAvailable(item)).map((item) => ({
    id: item.id,
    name: item.name,
    step: item.step as WardrobeStep,
    subtype: item.subtype,
    imageUri: item.imageUri,
  }));
}

export function stepLabel(step: WardrobeStep): string {
  switch (step) {
    case "arriba":
      return "Torso";
    case "abajo":
      return "Pantalones";
    case "calzado":
      return "Calzado";
    case "extras":
      return "Extras";
  }
}
