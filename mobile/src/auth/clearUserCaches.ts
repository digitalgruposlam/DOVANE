import AsyncStorage from "@react-native-async-storage/async-storage";

/** Cachés locales de datos de usuario (nunca deben cruzarse entre cuentas). */
export const USER_DATA_KEYS = [
  "dovane.userWardrobe",
  "dovane.visitedProducts",
  "dovane.savedOutfits",
  "dovane.planDays",
  "dovane.stylePhotos",
  "dovane.scanHistory",
] as const;

export async function clearUserCaches() {
  await AsyncStorage.multiRemove([...USER_DATA_KEYS]);
}
