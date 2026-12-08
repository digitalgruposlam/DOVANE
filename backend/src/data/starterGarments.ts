import type { Pool } from "mysql2/promise";

export type StarterGarment = {
  id: string;
  name: string;
  step: "arriba" | "abajo" | "calzado" | "extras";
  subtype: string;
  colorPrimary: string;
  imageUri: string;
  sortOrder: number;
};

export async function ensureStarterGarmentTable(pool: Pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS starter_garments (
      id VARCHAR(64) NOT NULL,
      name VARCHAR(120) NOT NULL,
      step VARCHAR(20) NOT NULL,
      subtype VARCHAR(40) NOT NULL,
      color_primary VARCHAR(40) NOT NULL,
      image_url TEXT NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      PRIMARY KEY (id)
    )
  `);
}

export async function listStarterGarments(pool: Pool): Promise<StarterGarment[]> {
  await ensureStarterGarmentTable(pool);
  const [rows] = await pool.query(
    `
      SELECT id, name, step, subtype, color_primary AS colorPrimary, image_url AS imageUri, sort_order AS sortOrder
      FROM starter_garments
      ORDER BY sort_order ASC, name ASC
    `,
  );
  return (rows as StarterGarment[]).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    step: row.step,
    subtype: String(row.subtype),
    colorPrimary: String(row.colorPrimary),
    imageUri: String(row.imageUri),
    sortOrder: Number(row.sortOrder) || 0,
  }));
}
