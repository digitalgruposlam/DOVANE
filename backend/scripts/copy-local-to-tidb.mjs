/**
 * Copia todas las filas de MySQL local → TiDB (MYSQL_* en .env).
 */
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.env") });

const sslEnabled = ["1", "true", "yes", "require"].includes(
  String(process.env.MYSQL_SSL ?? "").trim().toLowerCase(),
);

const local = await mysql.createConnection({
  host: "localhost",
  port: 3306,
  user: "root",
  password: process.env.LOCAL_MYSQL_PASSWORD || "",
  database: "dovane",
});

const remote = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 4000),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE || "dovane",
  ...(sslEnabled
    ? { ssl: { rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED !== "false" } }
    : {}),
});

console.log(`Destino: ${process.env.MYSQL_HOST}/${process.env.MYSQL_DATABASE}`);

const tables = ["users", "email_verifications", "user_data"];

for (const table of tables) {
  const [rows] = await local.query(`SELECT * FROM \`${table}\``);
  console.log(`${table}: ${rows.length} filas locales`);
  if (!rows.length) continue;

  // Limpia destino para evitar duplicados al reimportar.
  await remote.query(`DELETE FROM \`${table}\``);

  for (const row of rows) {
    const cols = Object.keys(row);
    const placeholders = cols.map(() => "?").join(", ");
    const sql = `INSERT INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES (${placeholders})`;
    const values = cols.map((col) => {
      const value = row[col];
      if (value instanceof Date) return value;
      if (value && typeof value === "object") return JSON.stringify(value);
      return value;
    });
    await remote.query(sql, values);
  }
  console.log(`${table}: copiado`);
}

for (const table of tables) {
  const [count] = await remote.query(`SELECT COUNT(*) AS n FROM \`${table}\``);
  console.log(`TiDB ${table}: ${count[0].n}`);
}

const [users] = await remote.query("SELECT id, email, name, provider, onboarded, tokens FROM users");
console.log("Usuarios en TiDB:", users);

await local.end();
await remote.end();
console.log("BD completa subida a TiDB");
