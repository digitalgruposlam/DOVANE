import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(root, ".env") });

const publicUrl = String(process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "");
const bucket = process.env.R2_BUCKET;
const dir = path.join(root, "tmp-starters");

const items = [
  {
    id: "starter-playera-blanca",
    file: "playera2.jpg",
    name: "Playera blanca",
    step: "arriba",
    subtype: "Playera",
    color: "blanco",
    sort: 1,
  },
  {
    id: "starter-camisa-negra",
    file: "camisa5.jpg",
    name: "Playera negra",
    step: "arriba",
    subtype: "Playera",
    color: "negro",
    sort: 2,
  },
  {
    id: "starter-jeans",
    file: "jeans3.jpg",
    name: "Jeans azul",
    step: "abajo",
    subtype: "Jeans",
    color: "azul",
    sort: 3,
  },
  {
    id: "starter-pantalon-negro",
    file: "pantalon4.jpg",
    name: "Pantalón negro",
    step: "abajo",
    subtype: "Pantalón",
    color: "negro",
    sort: 4,
  },
  {
    id: "starter-tenis-blancos",
    file: "tenis3.jpg",
    name: "Tenis blancos",
    step: "calzado",
    subtype: "Tenis",
    color: "blanco",
    sort: 5,
  },
  {
    id: "starter-zapatos",
    file: "zapatos.jpg",
    name: "Zapatos café",
    step: "calzado",
    subtype: "Zapatos",
    color: "marrón",
    sort: 6,
  },
  {
    id: "starter-chamarra",
    file: "chamarra.jpg",
    name: "Chamarra negra",
    step: "extras",
    subtype: "Chamarra",
    color: "negro",
    sort: 7,
  },
  {
    id: "starter-gorra",
    file: "gorra3.jpg",
    name: "Gorra gris",
    step: "extras",
    subtype: "Gorra",
    color: "gris",
    sort: 8,
  },
];

const s3 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

const pool = await mysql.createPool({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT ?? 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  ssl: String(process.env.MYSQL_SSL ?? "").toLowerCase() === "true" ? { rejectUnauthorized: false } : undefined,
});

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

for (const item of items) {
  const body = fs.readFileSync(path.join(dir, item.file));
  const key = `dovane/starters/${item.id}.jpg`;
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: "image/jpeg",
      CacheControl: "public, max-age=31536000",
    }),
  );
  const imageUrl = `${publicUrl}/${key}`;
  await pool.query(
    `
      INSERT INTO starter_garments (id, name, step, subtype, color_primary, image_url, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        step = VALUES(step),
        subtype = VALUES(subtype),
        color_primary = VALUES(color_primary),
        image_url = VALUES(image_url),
        sort_order = VALUES(sort_order)
    `,
    [item.id, item.name, item.step, item.subtype, item.color, imageUrl, item.sort],
  );
  console.log(item.id, imageUrl);
}

await pool.end();
console.log("starter garments listos");
