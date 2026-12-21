import { pullUserData, pushUserData } from "../auth/sync";

const apiBase = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";
import { WardrobeItem, WardrobeStep } from "./wardrobe";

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
  /** Cuándo se marcó sucia. Sale sola al cumplirse los días configurados. */
  dirtySince?: string | null;
  /** Sugerida la primera vez que el armario está vacío. */
  starter?: boolean;
  /** ISO date until which the garment is away / outside. */
  awayUntil?: string | null;
  attributes: GarmentAttributes;
  createdAt: string;
  updatedAt: string;
};

/** 1–10 días vuelve sola. null = la sacas tú, sin plazo. */
export type LaundryHoldDays = number | null;

export const LAUNDRY_MIN_DAYS = 1;
export const LAUNDRY_MAX_DAYS = 10;
/** Las de prueba que no se conservan se borran solas a los 7 días. */
export const STARTER_KEEP_DAYS = 7;

export type ClosetSettings = {
  starterSeeded: boolean;
  laundryHoldDays: LaundryHoldDays;
};

const DEFAULT_CLOSET_SETTINGS: ClosetSettings = {
  starterSeeded: false,
  laundryHoldDays: 2,
};

type ProfileExtra = {
  closet?: Partial<ClosetSettings>;
  [key: string]: unknown;
};

export function laundryHoldLabel(days: LaundryHoldDays) {
  if (days == null) return "Manual";
  if (days === 1) return "1 día";
  return `${days} días`;
}

export type SharedStarter = {
  id: string;
  name: string;
  step: WardrobeStep;
  subtype: string;
  imageUri: string;
  colorPrimary: string;
};

/** Catálogo único en la BD. Las fotos están en R2 y las ven todos. */
export async function fetchSharedStarters(): Promise<SharedStarter[]> {
  try {
    const response = await fetch(`${apiBase}/data/starters`);
    if (!response.ok) return [];
    const data = (await response.json()) as { items?: SharedStarter[] };
    return Array.isArray(data.items) ? data.items.filter((item) => item?.id && item.imageUri) : [];
  } catch {
    return [];
  }
}

function applySharedStarters(list: StoredGarment[], catalog: SharedStarter[]) {
  if (!catalog.length) return { items: list, changed: false };
  const byId = new Map(catalog.map((item) => [item.id, item]));
  let changed = false;
  const items = list.map((item) => {
    if (!item.starter) return item;
    const shared = byId.get(item.id);
    if (!shared) return item;
    if (
      item.imageUri === shared.imageUri &&
      item.name === shared.name &&
      item.subtype === shared.subtype &&
      item.step === shared.step &&
      item.attributes.colorPrimary === shared.colorPrimary
    ) {
      return item;
    }
    changed = true;
    return {
      ...item,
      name: shared.name,
      step: shared.step,
      subtype: shared.subtype,
      imageUri: shared.imageUri,
      attributes: { ...item.attributes, colorPrimary: shared.colorPrimary },
      updatedAt: new Date().toISOString(),
    };
  });
  return { items, changed };
}

function asHoldDays(value: unknown): LaundryHoldDays {
  if (value === null || value === "manual") return null;
  if (value === undefined) return DEFAULT_CLOSET_SETTINGS.laundryHoldDays;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_CLOSET_SETTINGS.laundryHoldDays;
  if (n < LAUNDRY_MIN_DAYS) return null;
  return Math.min(LAUNDRY_MAX_DAYS, Math.max(LAUNDRY_MIN_DAYS, Math.round(n)));
}

export async function readClosetSettings(expectedEmail?: string): Promise<ClosetSettings> {
  const raw = await pullUserData<ProfileExtra>("profileExtra", expectedEmail);
  return {
    starterSeeded: Boolean(raw?.closet?.starterSeeded),
    laundryHoldDays: asHoldDays(raw?.closet?.laundryHoldDays),
  };
}

async function writeClosetSettings(next: ClosetSettings) {
  const raw = (await pullUserData<ProfileExtra>("profileExtra")) ?? {};
  const ok = await pushUserData("profileExtra", {
    ...raw,
    closet: next,
  });
  if (!ok) {
    throw new Error("No se pudo guardar la configuración del armario.");
  }
}

function dropExpiredStarters(items: StoredGarment[], now = Date.now()) {
  const limit = STARTER_KEEP_DAYS * 24 * 60 * 60 * 1000;
  let changed = false;
  const next = items.filter((item) => {
    if (!item.starter) return true;
    const created = Date.parse(item.createdAt);
    if (Number.isNaN(created) || now - created < limit) return true;
    changed = true;
    return false;
  });
  return { items: next, changed };
}

function releaseExpiredDirty(items: StoredGarment[], holdDays: LaundryHoldDays, now = Date.now()) {
  if (holdDays == null) return { items, changed: false };
  let changed = false;
  const next = items.map((item) => {
    if (!item.dirty || !item.dirtySince) return item;
    const since = Date.parse(item.dirtySince);
    if (Number.isNaN(since)) return item;
    const until = since + holdDays * 24 * 60 * 60 * 1000;
    if (until > now) return item;
    changed = true;
    return {
      ...item,
      dirty: false,
      dirtySince: null,
      updatedAt: new Date().toISOString(),
    };
  });
  return { items: next, changed };
}

/** Solo BD por usuario. Saca sola la ropa sucia cuyo plazo ya venció. */
export async function readUserWardrobe(expectedEmail?: string): Promise<StoredGarment[]> {
  const remote = await pullUserData<StoredGarment[]>("wardrobe", expectedEmail);
  const list = Array.isArray(remote) ? remote.map(normalizeGarment) : [];
  const settings = await readClosetSettings(expectedEmail);
  const expired = dropExpiredStarters(list);
  const released = releaseExpiredDirty(expired.items, settings.laundryHoldDays);
  if (expired.changed || released.changed) await writeUserWardrobe(released.items, expectedEmail);
  return released.items;
}

/** Primera vez con armario vacío: el catálogo compartido. Si ya había prendas, no se agregan. */
export async function ensureStarterWardrobe(): Promise<StoredGarment[]> {
  const catalog = await fetchSharedStarters();
  const settings = await readClosetSettings();
  let list = await readUserWardrobe();
  const refreshed = applySharedStarters(list, catalog);
  if (refreshed.changed) {
    await writeUserWardrobe(refreshed.items);
    list = refreshed.items;
  }
  if (settings.starterSeeded || list.length > 0 || !catalog.length) {
    if (!settings.starterSeeded && list.length > 0) {
      await writeClosetSettings({ ...settings, starterSeeded: true });
    }
    return list;
  }

  const now = new Date().toISOString();
  const seeded: StoredGarment[] = catalog.map((item) => ({
    id: item.id,
    name: item.name,
    step: item.step,
    subtype: item.subtype,
    imageUri: item.imageUri,
    dirty: false,
    dirtySince: null,
    starter: true,
    awayUntil: null,
    attributes: {
      colorPrimary: item.colorPrimary,
      formality: "casual",
    },
    createdAt: now,
    updatedAt: now,
  }));
  await writeUserWardrobe(seeded);
  await writeClosetSettings({ ...settings, starterSeeded: true });
  return seeded;
}

export async function setLaundryHoldDays(days: LaundryHoldDays): Promise<StoredGarment[]> {
  const settings = await readClosetSettings();
  await writeClosetSettings({
    ...settings,
    laundryHoldDays: asHoldDays(days),
  });
  return readUserWardrobe();
}

async function writeUserWardrobe(items: StoredGarment[], expectedEmail?: string) {
  const ok = await pushUserData("wardrobe", items, expectedEmail);
  if (!ok) {
    throw new Error("No se pudo guardar el armario en la nube.");
  }
}

function normalizeGarment(item: StoredGarment): StoredGarment {
  const dirty = Boolean(item.dirty);
  return {
    ...item,
    dirty,
    dirtySince: dirty ? item.dirtySince || item.updatedAt || new Date().toISOString() : null,
    starter: Boolean(item.starter),
    awayUntil: item.awayUntil || null,
    attributes: item.attributes ?? {
      colorPrimary: "desconocido",
    },
    createdAt: item.createdAt || new Date().toISOString(),
    updatedAt: item.updatedAt || item.createdAt || new Date().toISOString(),
  };
}

export function laundryDaysLeft(item: StoredGarment, holdDays: LaundryHoldDays, now = Date.now()): number {
  if (holdDays == null || !item.dirty || !item.dirtySince) return 0;
  const since = Date.parse(item.dirtySince);
  if (Number.isNaN(since)) return 0;
  const until = since + holdDays * 24 * 60 * 60 * 1000;
  if (until <= now) return 0;
  return Math.max(1, Math.ceil((until - now) / (24 * 60 * 60 * 1000)));
}

export function isGarmentAvailable(item: StoredGarment, _now = Date.now()): boolean {
  return !item.dirty;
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
  expectedEmail?: string,
): Promise<StoredGarment> {
  const now = new Date().toISOString();
  const garment: StoredGarment = {
    ...input,
    dirty: Boolean(input.dirty),
    dirtySince: input.dirty ? now : null,
    awayUntil: input.awayUntil ?? null,
    createdAt: now,
    updatedAt: now,
  };
  const list = await readUserWardrobe(expectedEmail);
  await writeUserWardrobe([garment, ...list], expectedEmail);
  return garment;
}

export async function updateGarment(
  id: string,
  patch: Partial<
    Pick<StoredGarment, "name" | "size" | "dirty" | "dirtySince" | "awayUntil" | "subtype" | "step" | "starter">
  >,
  expectedEmail?: string,
): Promise<StoredGarment | null> {
  const list = await readUserWardrobe(expectedEmail);
  const index = list.findIndex((item) => item.id === id);
  if (index < 0) return null;
  const next: StoredGarment = {
    ...list[index],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  list[index] = next;
  await writeUserWardrobe(list, expectedEmail);
  return next;
}

/** La de prueba pasa a prenda normal, como si la hubiera escaneado. */
export async function keepStarterGarment(id: string): Promise<StoredGarment | null> {
  return updateGarment(id, { starter: false });
}

export async function deleteGarment(id: string): Promise<void> {
  const list = await readUserWardrobe();
  await writeUserWardrobe(list.filter((item) => item.id !== id));
}

/** Quita de un solo tajo las prendas de prueba que el usuario no conservó. */
export async function deleteStarterGarments(): Promise<StoredGarment[]> {
  const list = await readUserWardrobe();
  const next = list.filter((item) => !item.starter);
  await writeUserWardrobe(next);
  return next;
}

export async function markGarmentDirty(
  id: string,
  dirty: boolean,
): Promise<StoredGarment | null> {
  return updateGarment(id, {
    dirty,
    dirtySince: dirty ? new Date().toISOString() : null,
  });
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
  const list = await ensureStarterWardrobe();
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
      return "Pierna";
    case "calzado":
      return "Calzado";
    case "extras":
      return "Extras";
  }
}
