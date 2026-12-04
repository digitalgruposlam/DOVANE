import { v2 as cloudinary } from "cloudinary";
import { saveImageLocally } from "./localImage.service.js";
import { r2Configured, uploadImageToR2 } from "./r2.service.js";

let ready = false;

function ensureCloudinary() {
  if (ready) return true;
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME;
  const api_key = process.env.CLOUDINARY_API_KEY;
  const api_secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud_name || !api_key || !api_secret) return false;
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  ready = true;
  return true;
}

export async function uploadImageBase64(input: {
  imageBase64: string;
  mimeType?: string;
  folder?: string;
}): Promise<{ url: string; publicId: string; relativePath?: string }> {
  if (r2Configured()) {
    try {
      const uploaded = await uploadImageToR2(input);
      return { url: uploaded.url, publicId: uploaded.publicId };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "R2 no respondió";
      console.warn(`R2 no guardó la foto (${message}). Probando respaldo…`);
    }
  }

  if (ensureCloudinary()) {
    try {
      const mime = input.mimeType || "image/jpeg";
      const dataUri = input.imageBase64.startsWith("data:")
        ? input.imageBase64
        : `data:${mime};base64,${input.imageBase64}`;
      const result = await cloudinary.uploader.upload(dataUri, {
        folder: input.folder || "dovane",
        resource_type: "image",
      });
      return {
        url: result.secure_url,
        publicId: result.public_id,
      };
    } catch (error) {
      const message =
        error && typeof error === "object" && "message" in error
          ? String((error as { message?: unknown }).message)
          : "Cloudinary no respondió";
      console.warn(`Cloudinary no guardó la foto (${message}). Se guarda en el servidor.`);
    }
  }

  const saved = await saveImageLocally(input);
  return { url: "", publicId: saved.publicId, relativePath: saved.relativePath };
}
