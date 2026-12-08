/** Detecta si el texto pide un outfit/look completo en vez de una prenda suelta. */
export function looksLikeOutfitRequest(text: string): boolean {
  const raw = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  if (!raw) return false;

  if (
    /\b(outfit|look|conjunto|atuendo|vestimenta)\b/.test(raw) ||
    /\brecomienda(me)?\b/.test(raw) ||
    /\barmame\b/.test(raw) ||
    /\barma(me)?\b/.test(raw) ||
    /\bsugiere(me)?\b/.test(raw)
  ) {
    return true;
  }

  // Ocasiones típicas sin la palabra outfit.
  if (
    /\b(para\s+)?(boda|cita|oficina|trabajo|fiesta|viaje|universidad|escuela|frio|verano)\b/.test(
      raw,
    ) &&
    !/\b(chamarra|chaqueta|camisa|playera|pantalon|tenis|zapatos|vestido|falda|sudadera)\b/.test(raw)
  ) {
    return true;
  }

  return false;
}
