import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "dovane.shopFilters.coachSeen.v2";

export async function readShopFiltersCoachSeen(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === "1";
  } catch {
    return false;
  }
}

export async function writeShopFiltersCoachSeen() {
  await AsyncStorage.setItem(KEY, "1");
}
