import { pullUserData, pushUserData } from "../auth/sync";

export const MAX_STYLE_PHOTOS = 12;

export type SavedStylePhoto = {
  id: string;
  /** URL remota (R2) o data URI temporal mientras sube. */
  uri: string;
  createdAt: string;
};

/** Solo BD por usuario. Sin fallback a AsyncStorage (evita mezclar cuentas). */
export async function readStylePhotos(): Promise<SavedStylePhoto[]> {
  const remote = await pullUserData<SavedStylePhoto[]>("stylePhotos");
  if (!Array.isArray(remote)) return [];
  return remote
    .filter((item) => item && typeof item.id === "string" && typeof item.uri === "string")
    .slice(0, MAX_STYLE_PHOTOS);
}

export async function writeStylePhotos(photos: SavedStylePhoto[]) {
  const next = photos.slice(0, MAX_STYLE_PHOTOS);
  const ok = await pushUserData("stylePhotos", next);
  if (!ok) {
    throw new Error("No se pudieron guardar tus fotos de estilo en la nube.");
  }
  return next;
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
  await pushUserData("stylePhotos", []);
}
