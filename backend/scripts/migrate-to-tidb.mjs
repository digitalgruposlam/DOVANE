/**
 * Aplica el esquema DOVANE (y datos opcionales) a TiDB / MySQL.
 *
 * Uso:
 *   node scripts/migrate-to-tidb.mjs
 *   node scripts/migrate-to-tidb.mjs --with-data
 *
 * Lee MYSQL_* de backend/.env
 */
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.env") });

const withData = process.argv.includes("--with-data");
const sslEnabled = ["1", "true", "yes", "require"].includes(
  String(process.env.MYSQL_SSL ?? "").trim().toLowerCase(),
);

const config = {
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 4000),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE || "dovane",
  multipleStatements: true,
  ...(sslEnabled
    ? { ssl: { rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED !== "false" } }
    : {}),
};

for (const key of ["host", "user", "password"]) {
  if (!config[key]) {
    console.error(`Falta MYSQL_${key.toUpperCase()} en backend/.env`);
    process.exit(1);
  }
}

console.log(`Conectando a ${config.host}:${config.port} / ${config.database} (ssl=${sslEnabled})…`);
const conn = await mysql.createConnection(config);
await conn.query("SELECT 1");
console.log("Conexión OK");

const schemaSql = `
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  birth_date DATE NOT NULL,
  provider VARCHAR(20) NOT NULL DEFAULT 'email',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  phone VARCHAR(40) NULL,
  avatar_uri TEXT NULL,
  height_cm DECIMAL(6,2) NULL,
  weight_kg DECIMAL(6,2) NULL,
  top_size VARCHAR(10) NULL,
  pants_size VARCHAR(10) NULL,
  shoe_size VARCHAR(10) NULL,
  tokens INT NOT NULL DEFAULT 100,
  onboarded TINYINT(1) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS email_verifications (
  email VARCHAR(190) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  birth_date DATE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  code_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS user_data (
  email VARCHAR(190) NOT NULL,
  kind VARCHAR(40) NOT NULL,
  payload JSON NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (email, kind)
);
`;

await conn.query(schemaSql);
console.log("Esquema aplicado");

if (withData) {
  const dumpPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "data-dovane.sql");
  const dump = readFileSync(dumpPath, "utf8");
  const statements = dump
    .split(/;\s*\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith("--") && !s.startsWith("/*") && !/^LOCK TABLES|^UNLOCK TABLES|^SET /i.test(s));
  for (const statement of statements) {
    if (/^CREATE TABLE/i.test(statement)) continue;
    if (/^DROP TABLE/i.test(statement)) continue;
    try {
      await conn.query(statement);
    } catch (error) {
      console.warn("Skip:", statement.slice(0, 60).replace(/\s+/g, " "), "→", error.message);
    }
  }
  console.log("Datos importados (best effort)");
}

const [tables] = await conn.query("SHOW TABLES");
console.log("Tablas:", tables);
await conn.end();
console.log("Listo");
