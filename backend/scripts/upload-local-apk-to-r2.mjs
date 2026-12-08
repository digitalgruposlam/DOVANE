import dotenv from "dotenv";
import path from "path";
import { createReadStream, statSync } from "fs";
import { fileURLToPath } from "url";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
dotenv.config({ path: path.resolve(root, "backend/.env") });

const localPath = path.resolve(
  root,
  process.argv[2] || "web/downloads/DOVANE.apk",
);
const key = "downloads/DOVANE.apk";
const publicUrl = String(process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "");
const size = statSync(localPath).size;

const client = new S3Client({
  region: "auto",
  endpoint:
    process.env.R2_ENDPOINT ||
    `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

await client.send(
  new PutObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: key,
    Body: createReadStream(localPath),
    ContentType: "application/vnd.android.package-archive",
    ContentDisposition: 'attachment; filename="DOVANE.apk"',
    CacheControl: "public, max-age=300",
    ContentLength: size,
  }),
);

const url = `${publicUrl}/${key}`;
const check = await fetch(url, { method: "HEAD" });
console.log("PUBLIC_URL", url);
console.log(
  "HEAD",
  check.status,
  check.headers.get("content-type"),
  check.headers.get("content-disposition"),
  check.headers.get("content-length"),
);
