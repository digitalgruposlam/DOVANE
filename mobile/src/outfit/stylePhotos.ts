import AsyncStorage from "@react-native-async-storage/async-storage";
import { pullUserData, pushUserData } from "../auth/sync";

const KEY = "dovane.stylePhotos";
export const MAX_STYLE_PHOTOS = 12;

export type SavedStylePhoto = {
  id: string;
  /** data: URI or file URI that survives reloads when possible. */
  uri: string;
  createdAt: string;
};

export async function readStylePhotos(): Promise<SavedStylePhoto[]> {
  const remote = await pullUserData<SavedStylePhoto[]>("stylePhotos");
  if (Array.isArray(remote) && remote.length) {
    const sliced = remote.slice(0, MAX_STYLE_PHOTOS);
    await AsyncStorage.setItem(KEY, JSON.stringify(sliced));
    return sliced;
  }
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as SavedStylePhoto[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function writeStylePhotos(photos: SavedStylePhoto[]) {
  const next = photos.slice(0, MAX_STYLE_PHOTOS);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  void pushUserData("stylePhotos", next);
}

export async function upsertStylePhoto(photo: SavedStylePhoto) {
  const list = await readStylePhotos();
  const next = [photo, ...list.filter((item) => item.id !== photo.id)].slice(0, MAX_STYLE_PHOTOS);
  await writeStylePhotos(next);
  return next;
}

export async function removeStylePhoto(id: string) {
  const list = await readStylePhotos();
  const next = list.filter((item) => item.id !== id);
  await writeStylePhotos(next);
  return next;
}

export async function clearStylePhotos() {
  await AsyncStorage.removeItem(KEY);
}
