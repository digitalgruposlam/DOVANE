import type { Request, Response } from "express";
import { scanGarment } from "../ai/garmentScan.js";
import { reviewOutfit } from "../ai/outfitReview.js";
import { searchShopByImage, searchShopProducts } from "../ai/shopSearch.js";
import { generateVaneOutfit } from "../ai/vaneOutfit.js";
import { getRecommendations, recordRecommendation } from "../data/outfitRecommendations.js";
import { getPool } from "../models/user.model.js";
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

function readScanHints(raw: unknown) {
  if (!raw || typeof raw !== "object") return undefined;
  const hints = raw as Record<string, unknown>;
  const stepRaw = String(hints.step ?? "").trim();
  const step =
    stepRaw === "arriba" || stepRaw === "abajo" || stepRaw === "calzado" || stepRaw === "extras"
      ? stepRaw
      : undefined;
  const name = String(hints.name ?? "").trim().slice(0, 120);
  const subtype = String(hints.subtype ?? "").trim().slice(0, 80);
  const size = String(hints.size ?? "").trim().slice(0, 20);
  const colorPrimary = String(hints.colorPrimary ?? "").trim().slice(0, 40);
  if (!name && !step && !subtype && !size && !colorPrimary) return undefined;
  return {
    name: name || undefined,
    step,
    subtype: subtype || undefined,
    size: size || undefined,
    colorPrimary: colorPrimary || undefined,
  };
}

function allowedScanImageUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    const host = url.hostname.toLowerCase();
    const r2Host = String(process.env.R2_PUBLIC_URL || "")
      .trim()
      .replace(/^https?:\/\//i, "")
      .split("/")[0]
      .toLowerCase();
    if (r2Host && host === r2Host) return true;
    if (host.endsWith(".r2.dev")) return true;
    if (host.includes("cloudinary.com")) return true;
    if (host === "localhost" || host === "127.0.0.1") return true;
    return false;
  } catch {
    return false;
  }
}

async function loadScanImage(req: Request): Promise<{ imageBase64: string; mimeType: string }> {
  const imageUrl = String(req.body?.imageUrl ?? "").trim();
  if (imageUrl) {
    if (!allowedScanImageUrl(imageUrl)) {
      throw Object.assign(new Error("Esa URL de foto no está permitida."), { status: 400 });
    }
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw Object.assign(new Error("No pude leer la foto remota."), { status: 502 });
    }
    const mimeType = String(response.headers.get("content-type") || "image/jpeg")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      throw Object.assign(new Error("Usa una foto JPG, PNG o WEBP."), { status: 400 });
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length || buffer.length > 6_000_000) {
      throw Object.assign(new Error("Esa foto es demasiado pesada."), { status: 400 });
    }
    return { imageBase64: buffer.toString("base64"), mimeType };
  }

  const imageBase64 = String(req.body?.imageBase64 ?? "");
  const mimeType = String(req.body?.mimeType ?? "image/jpeg");
  if (!imageBase64 || imageBase64.length > 6_000_000) {
    throw Object.assign(new Error("Esa foto es demasiado pesada."), { status: 400 });
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    throw Object.assign(new Error("Usa una foto JPG, PNG o WEBP."), { status: 400 });
  }
  return { imageBase64, mimeType };
}

export async function garmentScan(req: Request, res: Response) {
  try {
    const hints = readScanHints(req.body?.hints);
    let image: { imageBase64: string; mimeType: string };
    try {
      image = await loadScanImage(req);
    } catch (error) {
      const status = Number((error as { status?: number })?.status) || 400;
      const message = error instanceof Error ? error.message : "Foto inválida.";
      res.status(status).json({ message });
      return;
    }
    const charged = await charge(req, res, "scan");
    if (!charged) return;
    try {
      const scan = await scanGarment(image.imageBase64, image.mimeType, hints);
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
    if (
      new Set(cleaned.map((item: { id: string }) => item.id)).size !== cleaned.length ||
      ["arriba", "abajo", "calzado"].some((step) => !cleaned.some((item: { step: string }) => item.step === step))
    ) {
      res.status(400).json({ message: "Necesitas prendas distintas de arriba, abajo y calzado para crear un outfit." });
      return;
    }

    const pool = getPool();
    if (!pool) {
      res.status(503).json({ message: "No se puede consultar el historial de recomendaciones." });
      return;
    }

    const charged = await charge(req, res, "vane");
    if (!charged) return;
    try {
      const history = await getRecommendations(pool, charged.email);
      const availableIds = new Set(cleaned.map((item: { id: string }) => item.id));
      const currentItemIds: string[] = Array.isArray(req.body?.currentItemIds)
        ? req.body.currentItemIds.filter((id: unknown): id is string => typeof id === "string" && availableIds.has(id)).slice(0, 5)
        : [];
      const result = await generateVaneOutfit({
        message,
        wardrobe: cleaned,
        profile,
        history,
        revision: req.body?.revision === true,
        quick: req.body?.quick === true && req.body?.revision !== true,
        currentItemIds,
      });
      await recordRecommendation(pool, charged.email, result.itemIds);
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
