import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { randomBytes } from "crypto";

let client: S3Client | null = null;

function extensionFor(mimeType: string) {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

function safeFolder(folder?: string) {
  const cleaned = (folder || "dovane").replace(/[^a-z0-9/_-]/gi, "").replace(/^\/+|\/+$/g, "");
  return cleaned || "dovane";
}

function publicBase() {
  return String(process.env.R2_PUBLIC_URL || "")
    .trim()
    .replace(/\/+$/, "");
}

export function r2Configured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET &&
      publicBase(),
  );
}

function getClient() {
  if (client) return client;
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("R2 no está configurado.");
  }
  client = new S3Client({
    region: "auto",
    endpoint: process.env.R2_ENDPOINT || `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  return client;
}

export async function uploadImageToR2(input: {
  imageBase64: string;
  mimeType?: string;
  folder?: string;
}): Promise<{ url: string; publicId: string }> {
  if (!r2Configured()) {
    throw new Error("R2 no está configurado.");
  }
  const mime = input.mimeType || "image/jpeg";
  const folder = safeFolder(input.folder);
  const filename = `${Date.now()}-${randomBytes(6).toString("hex")}.${extensionFor(mime)}`;
  const key = `${folder}/${filename}`;
  const raw = input.imageBase64.replace(/^data:[^;]+;base64,/, "");
  const body = Buffer.from(raw, "base64");
  if (!body.length) {
    throw new Error("La foto llegó vacía.");
  }

  await getClient().send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET,
      Key: key,
      Body: body,
      ContentType: mime,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return {
    url: `${publicBase()}/${key}`,
    publicId: key,
  };
}
