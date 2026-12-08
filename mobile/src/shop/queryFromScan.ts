/** Arma keywords de Google Shopping a partir del scan de una foto. */
export function queryFromGarmentScan(scan: {
  name?: string;
  subtype?: string;
  colorPrimary?: string;
  material?: string;
  silhouette?: string;
  formality?: string;
}): string {
  const bits = [
    scan.subtype,
    scan.colorPrimary,
    scan.material && !/desconoc|n\/a|na|otro/i.test(scan.material) ? scan.material : null,
    scan.name,
  ]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean);

  // Quita duplicados cercanos manteniendo orden.
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const bit of bits) {
    const key = bit.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(bit);
  }

  const query = unique.slice(0, 6).join(" ").replace(/\s+/g, " ").trim();
  return query.slice(0, 90);
}
