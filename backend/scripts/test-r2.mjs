import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.env") });

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucket = process.env.R2_BUCKET;
const endpoint = process.env.R2_ENDPOINT || `https://${accountId}.r2.cloudflarestorage.com`;
const publicUrl = String(process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "");

console.log({
  endpoint,
  bucket,
  publicUrl,
  accessKeyPrefix: accessKeyId?.slice(0, 8),
  accessKeyLen: accessKeyId?.length,
  secretLen: secretAccessKey?.length,
});

const client = new S3Client({
  region: "auto",
  endpoint,
  credentials: { accessKeyId, secretAccessKey },
});

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const key = `dovane/test/${Date.now()}-ping.png`;

try {
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: png,
      ContentType: "image/png",
    }),
  );
  const url = `${publicUrl}/${key}`;
  console.log("UPLOAD_OK", url);
  const res = await fetch(url);
  console.log("GET", res.status, res.headers.get("content-type"));
} catch (error) {
  console.error("UPLOAD_FAIL", error?.name || "Error", error?.message || error);
  console.error("status", error?.$metadata?.httpStatusCode, error?.Code);
}
