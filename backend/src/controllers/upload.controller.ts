import type { Request, Response } from "express";
import { uploadImageBase64 } from "../services/cloudinary.service.js";

export async function uploadImage(req: Request, res: Response) {
  try {
    const imageBase64 = String(req.body?.imageBase64 ?? "");
    const mimeType = String(req.body?.mimeType ?? "image/jpeg");
    const folder = String(req.body?.folder ?? "dovane");
    if (!imageBase64 || imageBase64.length > 8_000_000) {
      res.status(400).json({ message: "Esa foto es demasiado pesada." });
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      res.status(400).json({ message: "Usa una foto JPG, PNG o WEBP." });
      return;
    }
    const uploaded = await uploadImageBase64({ imageBase64, mimeType, folder });
    const host = req.get("host");
    const proto = req.get("x-forwarded-proto") || req.protocol;
    const url = uploaded.url || (host ? `${proto}://${host}${uploaded.relativePath}` : uploaded.relativePath || "");
    if (!url) {
      res.status(502).json({ message: "No se pudo guardar la foto." });
      return;
    }
    res.json({ ok: true, url, publicId: uploaded.publicId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo subir la foto.";
    res.status(502).json({ message });
  }
}
