import type { Request, Response } from "express";
import { getPool } from "../models/user.model.js";
import { getAllUserData, getUserData, isKind, setUserData } from "../models/userData.model.js";
import { listStarterGarments } from "../data/starterGarments.js";

/** Catálogo de prueba compartido. Las fotos viven en R2. */
export async function starters(_req: Request, res: Response) {
  const pool = getPool();
  if (!pool) {
    res.status(503).json({ message: "MySQL no está disponible." });
    return;
  }
  const items = await listStarterGarments(pool);
  res.json({ ok: true, items });
}

export async function pull(req: Request, res: Response) {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const kind = String(req.body?.kind ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ message: "Correo inválido." });
    return;
  }
  const pool = getPool();
  if (!pool) {
    res.status(503).json({ message: "MySQL no está disponible." });
    return;
  }
  if (kind === "all") {
    const data = await getAllUserData(pool, email);
    res.json({ ok: true, data });
    return;
  }
  if (!isKind(kind)) {
    res.status(400).json({ message: "Tipo de dato no válido." });
    return;
  }
  const payload = await getUserData(pool, email, kind);
  res.json({ ok: true, payload });
}

export async function push(req: Request, res: Response) {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const kind = String(req.body?.kind ?? "");
  const payload = req.body?.payload;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ message: "Correo inválido." });
    return;
  }
  if (!isKind(kind)) {
    res.status(400).json({ message: "Tipo de dato no válido." });
    return;
  }
  const pool = getPool();
  if (!pool) {
    res.status(503).json({ message: "MySQL no está disponible." });
    return;
  }
  await setUserData(pool, email, kind, payload);
  res.json({ ok: true });
}
