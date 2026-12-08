import dotenv from "dotenv";
import mysql from "mysql2/promise";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.env") });

const sslEnabled = ["1", "true", "yes", "require"].includes(
  String(process.env.MYSQL_SSL ?? "").trim().toLowerCase(),
);

const base = {
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 4000),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  ...(sslEnabled
    ? { ssl: { rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED !== "false" } }
    : {}),
};

const dbName = process.env.MYSQL_DATABASE || "dovane";

console.log(`Conectando a ${base.host}:${base.port}…`);
const admin = await mysql.createConnection(base);
await admin.query("SELECT 1 AS ok");
console.log("Conexión pública OK");

await admin.query(
  `CREATE DATABASE IF NOT EXISTS \`${dbName}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
);
console.log(`Database ${dbName} lista`);
await admin.end();

const conn = await mysql.createConnection({ ...base, database: dbName, multipleStatements: true });

await conn.query(`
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
`);

const [tables] = await conn.query("SHOW TABLES");
console.log(
  "Tablas:",
  tables.map((row) => Object.values(row)[0]),
);
await conn.end();
console.log("Esquema DOVANE aplicado en TiDB");
