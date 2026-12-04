import type { Request, Response } from "express";
import { scanGarment } from "../ai/garmentScan.js";
import { reviewOutfit } from "../ai/outfitReview.js";
import { searchShopProducts } from "../ai/shopSearch.js";
import { generateVaneOutfit } from "../ai/vaneOutfit.js";

export async function outfitReview(req: Request, res: Response) {
  try {
    const imageBase64 = String(req.body?.imageBase64 ?? "");
    const mimeType = String(req.body?.mimeType ?? "image/jpeg");
    if (!imageBase64 || imageBase64.length > 6_000_000) {
      res.status(400).json({ message: "Esa foto es demasiado pesada." });
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      res.status(400).json({ message: "Usa una foto JPG, PNG o WEBP." });
      return;
    }
    const review = await reviewOutfit(imageBase64, mimeType);
    res.json(review);
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo revisar la foto.";
    res.status(502).json({ message });
  }
}

export async function garmentScan(req: Request, res: Response) {
  try {
    const imageBase64 = String(req.body?.imageBase64 ?? "");
    const mimeType = String(req.body?.mimeType ?? "image/jpeg");
    if (!imageBase64 || imageBase64.length > 6_000_000) {
      res.status(400).json({ message: "Esa foto es demasiado pesada." });
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      res.status(400).json({ message: "Usa una foto JPG, PNG o WEBP." });
      return;
    }
    const scan = await scanGarment(imageBase64, mimeType);
    res.json(scan);
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo analizar la prenda.";
    res.status(502).json({ message });
  }
}

export async function vaneOutfit(req: Request, res: Response) {
  try {
    const message = String(req.body?.message ?? "").trim();
    const wardrobe = Array.isArray(req.body?.wardrobe) ? req.body.wardrobe : [];
    const profile = req.body?.profile && typeof req.body.profile === "object" ? req.body.profile : undefined;

    if (message.length < 2) {
      res.status(400).json({ message: "Cuéntale a VANE para qué quieres el outfit." });
      return;
    }
    if (!wardrobe.length) {
      res.status(400).json({ message: "Primero agrega prendas a tu armario." });
      return;
    }

    const cleaned = wardrobe
      .map((item: Record<string, unknown>) => ({
        id: String(item?.id ?? ""),
        name: String(item?.name ?? ""),
        step: String(item?.step ?? "") as "arriba" | "abajo" | "calzado" | "extras",
        subtype: String(item?.subtype ?? ""),
      }))
      .filter(
        (item: { id: string; step: string }) =>
          item.id && ["arriba", "abajo", "calzado", "extras"].includes(item.step),
      );

    const result = await generateVaneOutfit({
      message,
      wardrobe: cleaned,
      profile: profile
        ? {
            name: profile.name ? String(profile.name) : undefined,
            heightCm: Number(profile.heightCm) || undefined,
            weightKg: Number(profile.weightKg) || undefined,
            topSize: profile.topSize ? String(profile.topSize) : undefined,
            pantsSize: profile.pantsSize ? String(profile.pantsSize) : undefined,
            shoeSize: profile.shoeSize ? String(profile.shoeSize) : undefined,
          }
        : undefined,
    });
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "VANE no pudo armar el look.";
    res.status(502).json({ message });
  }
}

export async function shopSearch(req: Request, res: Response) {
  try {
    const mode = req.body?.mode === "search" ? "search" : "recommend";
    const query = String(req.body?.query ?? "").trim();
    const profile = req.body?.profile && typeof req.body.profile === "object" ? req.body.profile : undefined;
    const visited = Array.isArray(req.body?.visited) ? req.body.visited : [];

    if (mode === "search" && query.length < 2) {
      res.status(400).json({ message: "Escribe qué prenda o look buscas." });
      return;
    }

    const result = await searchShopProducts({
      mode,
      query,
      profile: profile
        ? {
            name: profile.name ? String(profile.name) : undefined,
            heightCm: Number(profile.heightCm) || undefined,
            weightKg: Number(profile.weightKg) || undefined,
            topSize: profile.topSize ? String(profile.topSize) : undefined,
            pantsSize: profile.pantsSize ? String(profile.pantsSize) : undefined,
            shoeSize: profile.shoeSize ? String(profile.shoeSize) : undefined,
          }
        : undefined,
      visited: visited
        .map((item: Record<string, unknown>) => ({
          name: String(item?.name ?? ""),
          priceLabel: item?.priceLabel ? String(item.priceLabel) : undefined,
        }))
        .filter((item: { name: string }) => item.name),
    });
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo buscar en tiendas.";
    res.status(502).json({ message });
  }
}
