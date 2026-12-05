import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import {
  createWriteStream,
  createReadStream,
  mkdirSync,
  statSync,
} from "fs";
import { pipeline } from "stream/promises";
import { Readable } from "stream";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
dotenv.config({ path: path.resolve(root, "backend/.env") });

const apkSrc =
  process.env.APK_SOURCE_URL ||
  "https://expo.dev/artifacts/eas/-GdKdUAR2XmqsBB-6mudPYkgKRXoOwKs2I4hN9ZcG00.apk";
const localPath = path.resolve(root, "web/downloads/DOVANE.apk");
const key = "downloads/DOVANE.apk";
const publicUrl = String(process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "");

mkdirSync(path.dirname(localPath), { recursive: true });

console.log("Downloading APK...");
const res = await fetch(apkSrc);
if (!res.ok || !res.body) {
  throw new Error(`Download failed ${res.status}`);
}

await pipeline(Readable.fromWeb(res.body), createWriteStream(localPath));
const size = statSync(localPath).size;
console.log("Downloaded bytes", size);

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

console.log("Uploading to R2 as", key);
await client.send(
  new PutObjectCommand({
    Bucket: process.env.R2_BUCKET,
    Key: key,
    Body: createReadStream(localPath),
    ContentType: "application/vnd.android.package-archive",
    ContentDisposition: 'attachment; filename="DOVANE.apk"',
    CacheControl: "public, max-age=3600",
    ContentLength: size,
  }),
);

const url = `${publicUrl}/${key}`;
console.log("PUBLIC_URL", url);
const check = await fetch(url, { method: "HEAD" });
console.log(
  "HEAD",
  check.status,
  check.headers.get("content-type"),
  check.headers.get("content-disposition"),
  check.headers.get("content-length"),
);
