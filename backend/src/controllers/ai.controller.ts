import type { Request, Response } from "express";
import { scanGarment } from "../ai/garmentScan.js";
import { reviewOutfit } from "../ai/outfitReview.js";
import { searchShopByImage, searchShopProducts } from "../ai/shopSearch.js";
import { generateVaneOutfit } from "../ai/vaneOutfit.js";
import {
  refundTrialAction,
  spendTrialAction,
  trialBlockMessage,
  type TrialAction,
} from "../auth/store.js";
import { friendlyShoppingError } from "../shop/productSanitize.js";

function readEmail(req: Request) {
  return String(req.body?.email ?? "").trim().toLowerCase();
}

async function charge(req: Request, res: Response, action: TrialAction) {
  const email = readEmail(req);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(401).json({
      message: "Inicia sesión para usar tus tokens.",
      code: "trial_empty",
      tokens: 0,
    });
    return null;
  }
  const spent = await spendTrialAction(email, action);
  if (spent.ok === false) {
    res.status(402).json({
      message: trialBlockMessage(spent.code, spent.tokens),
      code: spent.code,
      tokens: spent.tokens,
    });
    return null;
  }
  return { email, tokens: spent.tokens };
}

function readDressPreference(value: unknown): "mujer" | "hombre" | "indistinto" | undefined {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "mujer" || raw === "hombre" || raw === "indistinto") return raw;
  return undefined;
}

function readProfile(raw: unknown) {
  if (!raw || typeof raw !== "object") return undefined;
  const profile = raw as Record<string, unknown>;
  return {
    name: profile.name ? String(profile.name).slice(0, 80) : undefined,
    heightCm: Number(profile.heightCm) || undefined,
    weightKg: Number(profile.weightKg) || undefined,
    topSize: profile.topSize ? String(profile.topSize).slice(0, 20) : undefined,
    pantsSize: profile.pantsSize ? String(profile.pantsSize).slice(0, 20) : undefined,
    shoeSize: profile.shoeSize ? String(profile.shoeSize).slice(0, 20) : undefined,
    dressPreference: readDressPreference(profile.dressPreference),
  };
}

function readShopFilters(raw: unknown): {
  maxBudgetMxn: number | null;
  sort: "relevance" | "price_asc" | "price_desc";
  condition: "any" | "new";
  useMySizes: boolean;
} | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const filters = raw as Record<string, unknown>;
  const maxRaw = Number(filters.maxBudgetMxn);
  const maxBudgetMxn =
    Number.isFinite(maxRaw) && maxRaw > 0 ? Math.min(Math.round(maxRaw), 999999) : null;
  const sort =
    filters.sort === "price_asc" || filters.sort === "price_desc" || filters.sort === "relevance"
      ? filters.sort
      : "relevance";
  const condition = filters.condition === "new" ? "new" : "any";
  const useMySizes = filters.useMySizes !== false;
  return { maxBudgetMxn, sort, condition, useMySizes };
}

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
    const charged = await charge(req, res, "scan");
    if (!charged) return;
    try {
      const scan = await scanGarment(imageBase64, mimeType);
      res.json({ ...scan, tokens: charged.tokens });
    } catch (error) {
      const tokens = await refundTrialAction(charged.email, "scan");
      const message = error instanceof Error ? error.message : "No se pudo analizar la prenda.";
      res.status(502).json({ message, tokens });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo analizar la prenda.";
    res.status(502).json({ message });
  }
}

export async function vaneOutfit(req: Request, res: Response) {
  try {
    const message = String(req.body?.message ?? "").trim().slice(0, 800);
    const wardrobe = Array.isArray(req.body?.wardrobe) ? req.body.wardrobe : [];
    const profile = readProfile(req.body?.profile);

    if (message.length < 2) {
      res.status(400).json({ message: "Cuéntale a VANE para qué quieres el outfit." });
      return;
    }
    if (!wardrobe.length) {
      res.status(400).json({ message: "Primero agrega prendas a tu armario." });
      return;
    }
    if (wardrobe.length > 120) {
      res.status(400).json({ message: "Demasiadas prendas en la petición." });
      return;
    }

    const cleaned = wardrobe
      .map((item: Record<string, unknown>) => ({
        id: String(item?.id ?? "").slice(0, 80),
        name: String(item?.name ?? "").slice(0, 120),
        step: String(item?.step ?? "") as "arriba" | "abajo" | "calzado" | "extras",
        subtype: String(item?.subtype ?? "").slice(0, 80),
      }))
      .filter(
        (item: { id: string; step: string }) =>
          item.id && ["arriba", "abajo", "calzado", "extras"].includes(item.step),
      );

    if (!cleaned.length) {
      res.status(400).json({ message: "Primero agrega prendas a tu armario." });
      return;
    }

    const charged = await charge(req, res, "vane");
    if (!charged) return;
    try {
      const result = await generateVaneOutfit({
        message,
        wardrobe: cleaned,
        profile,
      });
      res.json({ ...result, tokens: charged.tokens });
    } catch (error) {
      const tokens = await refundTrialAction(charged.email, "vane");
      const message = error instanceof Error ? error.message : "VANE no pudo armar el look.";
      res.status(502).json({ message, tokens });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "VANE no pudo armar el look.";
    res.status(502).json({ message });
  }
}

export async function shopVisualSearch(req: Request, res: Response) {
  try {
    const imageBase64 = String(req.body?.imageBase64 ?? "");
    const mimeType = String(req.body?.mimeType ?? "image/jpeg");
    const profile = readProfile(req.body?.profile);
    const filters = readShopFilters(req.body?.filters);

    if (!imageBase64 || imageBase64.length > 6_000_000) {
      res.status(400).json({ message: "Esa foto es demasiado pesada." });
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      res.status(400).json({ message: "Usa una foto JPG, PNG o WEBP." });
      return;
    }

    const charged = await charge(req, res, "shop_photo");
    if (!charged) return;
    try {
      const result = await searchShopByImage({
        imageBase64,
        mimeType,
        profile,
        filters,
      });
      res.json({ ...result, tokens: charged.tokens });
    } catch (error) {
      const tokens = await refundTrialAction(charged.email, "shop_photo");
      const message =
        error instanceof Error ? error.message : "No se pudo buscar con esa foto.";
      res.status(502).json({ message, tokens });
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo buscar con esa foto.";
    res.status(502).json({ message });
  }
}

export async function shopSearch(req: Request, res: Response) {
  try {
    const rawMode = String(req.body?.mode ?? "").trim().toLowerCase();
    const mode =
      rawMode === "search" ? "search" : rawMode === "outfit" ? "outfit" : "recommend";
    const query = String(req.body?.query ?? "").trim().slice(0, 220);
    const profile = readProfile(req.body?.profile);
    const filters = readShopFilters(req.body?.filters);
    const visitedRaw = Array.isArray(req.body?.visited) ? req.body.visited : [];

    if (mode === "search" && query.length < 2) {
      res.status(400).json({ message: "Escribe qué prenda o look buscas." });
      return;
    }

    const visited = visitedRaw
      .slice(0, 12)
      .map((item: Record<string, unknown>) => ({
        name: String(item?.name ?? "").slice(0, 120),
        priceLabel: item?.priceLabel ? String(item.priceLabel).slice(0, 40) : undefined,
      }))
      .filter((item: { name: string }) => item.name);

    const charged = await charge(req, res, "shop_text");
    if (!charged) return;
    try {
      const result = await searchShopProducts({
        mode,
        query,
        profile,
        filters,
        visited,
      });
      res.json({ ...result, tokens: charged.tokens });
    } catch (error) {
      const tokens = await refundTrialAction(charged.email, "shop_text");
      const message = friendlyShoppingError(
        error,
        String(req.body?.query ?? "")
          .trim()
          .split(/\s+/)
          .slice(0, 3)
          .join(" "),
      );
      res.status(502).json({ message, tokens });
    }
  } catch (error) {
    const message = friendlyShoppingError(
      error,
      String(req.body?.query ?? "")
        .trim()
        .split(/\s+/)
        .slice(0, 3)
        .join(" "),
    );
    res.status(502).json({ message });
  }
}
