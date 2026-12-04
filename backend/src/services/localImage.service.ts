import { randomBytes } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const uploadsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../uploads");

function extensionFor(mimeType: string) {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

function safeFolder(folder?: string) {
  const cleaned = (folder || "dovane").replace(/[^a-z0-9/_-]/gi, "").replace(/^\/+|\/+$/g, "");
  return cleaned || "dovane";
}

export async function saveImageLocally(input: {
  imageBase64: string;
  mimeType?: string;
  folder?: string;
}): Promise<{ relativePath: string; publicId: string }> {
  const mime = input.mimeType || "image/jpeg";
  const folder = safeFolder(input.folder);
  const dir = path.join(uploadsRoot, folder);
  await mkdir(dir, { recursive: true });
  const filename = `${Date.now()}-${randomBytes(6).toString("hex")}.${extensionFor(mime)}`;
  const raw = input.imageBase64.replace(/^data:[^;]+;base64,/, "");
  const buffer = Buffer.from(raw, "base64");
  if (!buffer.length) {
    throw new Error("La foto llegó vacía.");
  }
  await writeFile(path.join(dir, filename), buffer);
  const publicId = `${folder}/${filename}`;
  return { relativePath: `/uploads/${publicId}`, publicId };
}
