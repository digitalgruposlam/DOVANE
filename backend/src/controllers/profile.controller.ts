import type { Request, Response } from "express";
import { getFullProfile, saveFullProfile } from "../models/user.model.js";

export async function getProfile(req: Request, res: Response) {
  const email = String(req.body?.email ?? req.query?.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ message: "Correo inválido." });
    return;
  }
  const profile = await getFullProfile(email);
  if (profile === "missing") {
    res.status(404).json({ message: "No encontramos tu cuenta." });
    return;
  }
  res.json({ ok: true, ...profile });
}

export async function saveProfile(req: Request, res: Response) {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ message: "Correo inválido." });
    return;
  }

  const profile = await saveFullProfile(email, {
    name: req.body?.name ? String(req.body.name) : undefined,
    birthDate: req.body?.birthDate ? String(req.body.birthDate) : undefined,
    phone: req.body?.phone !== undefined ? (req.body.phone ? String(req.body.phone) : null) : undefined,
    avatarUri:
      req.body?.avatarUri !== undefined
        ? req.body.avatarUri
          ? String(req.body.avatarUri)
          : null
        : undefined,
    heightCm:
      req.body?.heightCm !== undefined
        ? req.body.heightCm == null
          ? null
          : Number(req.body.heightCm)
        : undefined,
    weightKg:
      req.body?.weightKg !== undefined
        ? req.body.weightKg == null
          ? null
          : Number(req.body.weightKg)
        : undefined,
    topSize:
      req.body?.topSize !== undefined
        ? req.body.topSize
          ? String(req.body.topSize)
          : null
        : undefined,
    pantsSize:
      req.body?.pantsSize !== undefined
        ? req.body.pantsSize
          ? String(req.body.pantsSize)
          : null
        : undefined,
    shoeSize:
      req.body?.shoeSize !== undefined
        ? req.body.shoeSize
          ? String(req.body.shoeSize)
          : null
        : undefined,
    dressPreference:
      req.body?.dressPreference !== undefined
        ? (() => {
            const raw = String(req.body.dressPreference ?? "").trim().toLowerCase();
            return raw === "mujer" || raw === "hombre" || raw === "indistinto" ? raw : null;
          })()
        : undefined,
    budgetTier:
      req.body?.budgetTier !== undefined
        ? (() => {
            const raw = String(req.body.budgetTier ?? "").trim().toLowerCase();
            return raw === "economico" || raw === "medio" || raw === "alto" ? raw : null;
          })()
        : undefined,
    onboarded: req.body?.onboarded !== undefined ? Boolean(req.body.onboarded) : undefined,
  });

  if (profile === "missing") {
    res.status(404).json({ message: "No encontramos tu cuenta." });
    return;
  }
  res.json({ ok: true, ...profile });
}
