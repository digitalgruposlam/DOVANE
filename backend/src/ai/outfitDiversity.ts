import type { VaneWardrobeItem } from "./vaneOutfit.js";

export const RECOMMENDATION_LIMIT = 30;
const COOLDOWN = 3;

export function readRecommendations(value: unknown): string[][] {
  if (value === null) return [];
  if (
    !Array.isArray(value) ||
    !value.every((entry): entry is string[] =>
      Array.isArray(entry) && entry.length > 0 && entry.length <= 5 &&
      entry.every((id) => typeof id === "string" && id.length > 0 && id.length <= 80),
    )
  ) {
    throw new Error("El historial de recomendaciones no es válido.");
  }
  return value.slice(-RECOMMENDATION_LIMIT);
}

export function planDiversity(
  wardrobe: VaneWardrobeItem[],
  history: string[][],
  revision: boolean,
  random: () => number = Math.random,
) {
  const counts = new Map<string, number>();
  const recent = new Set(history.slice(-COOLDOWN).flat());
  for (const outfit of history) {
    for (const id of new Set(outfit)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const ordered = wardrobe
    .map((item) => {
      const penalty = (counts.get(item.id) ?? 0) + (recent.has(item.id) ? COOLDOWN : 0);
      return { item, rank: -Math.log(Math.max(Number.EPSILON, random())) * (1 + penalty) };
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
  const required = ordered.filter((item) => item.step !== "extras");
  const varying = required.filter(
    (item) => required.some((other) => other.step === item.step && other.id !== item.id),
  );
  const candidates = varying.length ? varying : required;
  const previous = new Set(history.at(-1) ?? []);
  const fresh = candidates.filter((item) => !recent.has(item.id));
  const notPrevious = candidates.filter((item) => !previous.has(item.id));
  const anchor = revision ? undefined : (fresh[0] ?? notPrevious[0] ?? candidates[0]);
  return { ordered, anchor, recent: history.slice(-COOLDOWN) };
}
