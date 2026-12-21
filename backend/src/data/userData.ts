import type { Pool } from "mysql2/promise";

export type UserDataKind =
  | "wardrobe"
  | "stylePhotos"
  | "savedOutfits"
  | "visitedProducts"
  | "profileExtra"
  | "outfitRecommendations";

const KINDS: UserDataKind[] = [
  "wardrobe",
  "stylePhotos",
  "savedOutfits",
  "visitedProducts",
  "profileExtra",
  "outfitRecommendations",
];

export async function ensureUserDataTables(pool: Pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_data (
      email VARCHAR(190) NOT NULL,
      kind VARCHAR(40) NOT NULL,
      payload JSON NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (email, kind)
    )
  `);

  // Extiende perfil de usuarios si faltan columnas (MySQL 8+ ignora error en algunos casos).
  const alters = [
    "ALTER TABLE users ADD COLUMN phone VARCHAR(40) NULL",
    "ALTER TABLE users ADD COLUMN avatar_uri TEXT NULL",
    "ALTER TABLE users ADD COLUMN height_cm DECIMAL(6,2) NULL",
    "ALTER TABLE users ADD COLUMN weight_kg DECIMAL(6,2) NULL",
    "ALTER TABLE users ADD COLUMN top_size VARCHAR(10) NULL",
    "ALTER TABLE users ADD COLUMN pants_size VARCHAR(10) NULL",
    "ALTER TABLE users ADD COLUMN shoe_size VARCHAR(10) NULL",
    "ALTER TABLE users ADD COLUMN tokens INT NOT NULL DEFAULT 84",
    "ALTER TABLE users ADD COLUMN shop_text_uses INT NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN shop_photo_uses INT NOT NULL DEFAULT 0",
    "ALTER TABLE users MODIFY tokens INT NOT NULL DEFAULT 84",
    "ALTER TABLE users ADD COLUMN onboarded TINYINT(1) NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN dress_preference VARCHAR(20) NULL",
    "ALTER TABLE users ADD COLUMN budget_tier VARCHAR(20) NULL",
  ];
  for (const sql of alters) {
    try {
      await pool.query(sql);
    } catch {
      // columna ya existe
    }
  }
  try {
    await pool.query("UPDATE users SET tokens = 84 WHERE tokens > 84");
  } catch {
    // la columna aún no está
  }
}

export function isKind(value: string): value is UserDataKind {
  return KINDS.includes(value as UserDataKind);
}

export async function getUserData(pool: Pool, email: string, kind: UserDataKind) {
  const [rows] = await pool.query(
    "SELECT payload FROM user_data WHERE email = ? AND kind = ? LIMIT 1",
    [email, kind],
  );
  const row = (rows as { payload: unknown }[])[0];
  if (!row) return null;
  const payload = row.payload;
  if (typeof payload === "string") {
    try {
      return JSON.parse(payload);
    } catch {
      return null;
    }
  }
  return payload;
}

export async function setUserData(pool: Pool, email: string, kind: UserDataKind, payload: unknown) {
  await pool.query(
    `
      INSERT INTO user_data (email, kind, payload)
      VALUES (?, ?, CAST(? AS JSON))
      ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = CURRENT_TIMESTAMP
    `,
    [email, kind, JSON.stringify(payload ?? null)],
  );
}

export async function clearUserData(pool: Pool, email: string) {
  await pool.query("DELETE FROM user_data WHERE email = ?", [email]);
}

export async function getAllUserData(pool: Pool, email: string) {
  const [rows] = await pool.query(
    "SELECT kind, payload FROM user_data WHERE email = ?",
    [email],
  );
  const out: Record<string, unknown> = {};
  for (const row of rows as { kind: string; payload: unknown }[]) {
    let payload = row.payload;
    if (typeof payload === "string") {
      try {
        payload = JSON.parse(payload);
      } catch {
        payload = null;
      }
    }
    out[row.kind] = payload;
  }
  return out;
}
