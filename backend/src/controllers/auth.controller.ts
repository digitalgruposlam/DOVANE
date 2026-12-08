import type { Request, Response } from "express";
import { sendVerificationCode } from "../auth/mail.js";
import { ageFromIso, passwordIsValid } from "../auth/rules.js";
import {
  changePassword,
  confirmAccountDelete,
  confirmEmailChange,
  emailExists,
  getPool,
  loginWithEmail,
  makeCode,
  refreshCode,
  savePending,
  startAccountDelete,
  startEmailChange,
  updateProfile,
  upsertGoogleUser,
  verifyAndCreate,
  verifyPassword,
} from "../models/user.model.js";
import { clearUserData } from "../models/userData.model.js";
import { verifyGoogleAuthCode, verifyGoogleIdToken } from "../services/google.service.js";

export async function emailStart(req: Request, res: Response) {
  try {
    const name = String(req.body?.name ?? "").trim();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const birthDate = String(req.body?.birthDate ?? "");
    const password = String(req.body?.password ?? "");
    const age = ageFromIso(birthDate);

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ message: "Escribe tu nombre." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ message: "Ese correo no es válido." });
      return;
    }
    if (age === null || age > 120) {
      res.status(400).json({ message: "Usa una fecha real." });
      return;
    }
    if (age < 13) {
      res.status(400).json({ message: "Necesitas tener al menos 13 años." });
      return;
    }
    if (!passwordIsValid(password)) {
      res.status(400).json({ message: "La contraseña todavía no cumple las condiciones." });
      return;
    }
    if (await emailExists(email)) {
      res.status(409).json({ message: "Ese correo ya tiene cuenta. Inicia sesión." });
      return;
    }

    const code = makeCode();
    await savePending({ name, email, birthDate, password, code });
    await sendVerificationCode({ email, name, code });
    res.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo crear la cuenta.";
    res.status(502).json({ message });
  }
}

export async function emailResend(req: Request, res: Response) {
  try {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const code = makeCode();
    const name = await refreshCode(email, code);
    if (!name) {
      res.status(404).json({ message: "Empieza de nuevo el registro." });
      return;
    }
    await sendVerificationCode({ email, name, code });
    res.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo reenviar el código.";
    res.status(502).json({ message });
  }
}

export async function emailVerify(req: Request, res: Response) {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const code = String(req.body?.code ?? "").trim();
  const result = await verifyAndCreate(email, code);
  if (result === "missing") {
    res.status(404).json({ message: "Empieza de nuevo el registro." });
    return;
  }
  if (result === "expired") {
    res.status(400).json({ message: "Ese código ya venció. Pide otro." });
    return;
  }
  if (result === "invalid") {
    res.status(400).json({ message: "Ese código no es." });
    return;
  }
  res.json({ ok: true, name: result.name, birthDate: result.birthDate, email: result.email });
}

export async function emailLogin(req: Request, res: Response) {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  const result = await loginWithEmail(email, password);
  if (result === "missing" || result === "invalid") {
    res.status(401).json({ message: "Correo o contraseña incorrectos." });
    return;
  }
  res.json({
    ok: true,
    name: result.name,
    email: result.email,
    birthDate: result.birthDate,
    phone: result.phone,
    avatarUri: result.avatarUri,
    heightCm: result.heightCm,
    weightKg: result.weightKg,
    topSize: result.topSize,
    pantsSize: result.pantsSize,
    shoeSize: result.shoeSize,
    tokens: result.tokens,
    onboarded: result.onboarded,
    provider: result.provider,
  });
}

export async function googleLogin(req: Request, res: Response) {
  try {
    const idToken = String(req.body?.idToken ?? "").trim();
    const code = String(req.body?.code ?? "").trim();
    const birthDate = req.body?.birthDate ? String(req.body.birthDate) : undefined;
    if (!idToken && !code) {
      res.status(400).json({ message: "Falta el token o el código de Google." });
      return;
    }
    const google = code
      ? await verifyGoogleAuthCode(code)
      : await verifyGoogleIdToken(idToken);
    const profile = await upsertGoogleUser({
      email: google.email,
      name: google.name,
      avatarUri: google.picture,
      birthDate,
    });
    res.json({ ok: true, ...profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo entrar con Google.";
    res.status(401).json({ message });
  }
}

export async function profileUpdate(req: Request, res: Response) {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const name = req.body?.name ? String(req.body.name) : undefined;
  const birthDate = req.body?.birthDate ? String(req.body.birthDate) : undefined;
  if (!email) {
    res.status(400).json({ message: "Falta el correo." });
    return;
  }
  const result = await updateProfile(email, { name, birthDate });
  if (result === "missing") {
    res.status(404).json({ message: "No encontramos tu cuenta." });
    return;
  }
  res.json({ ok: true, name: result.name, birthDate: result.birthDate });
}

export async function emailChangeStart(req: Request, res: Response) {
  try {
    const currentEmail = String(req.body?.currentEmail ?? "").trim().toLowerCase();
    const newEmail = String(req.body?.newEmail ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    const code = makeCode();
    const result = await startEmailChange({ currentEmail, newEmail, password, code });
    if (result === "missing" || result === "invalid") {
      res.status(401).json({ message: "Contraseña incorrecta." });
      return;
    }
    if (result === "taken") {
      res.status(409).json({ message: "Ese correo ya está en uso." });
      return;
    }
    if (result === "same") {
      res.status(400).json({ message: "Escribe un correo distinto." });
      return;
    }
    await sendVerificationCode({
      email: newEmail,
      name: result.name,
      code,
      purpose: "email-change",
    });
    res.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo cambiar el correo.";
    res.status(502).json({ message });
  }
}

export async function emailChangeConfirm(req: Request, res: Response) {
  const newEmail = String(req.body?.newEmail ?? "").trim().toLowerCase();
  const code = String(req.body?.code ?? "").trim();
  const result = await confirmEmailChange(newEmail, code);
  if (result === "missing") {
    res.status(404).json({ message: "Empieza de nuevo el cambio de correo." });
    return;
  }
  if (result === "expired") {
    res.status(400).json({ message: "Ese código ya venció. Pide otro." });
    return;
  }
  if (result === "invalid") {
    res.status(400).json({ message: "Ese código no es." });
    return;
  }
  res.json({ ok: true, name: result.name, email: result.email, birthDate: result.birthDate });
}

export async function clearData(req: Request, res: Response) {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
    res.status(400).json({ message: "Escribe tu correo y tu contraseña." });
    return;
  }
  const result = await verifyPassword(email, password);
  if (result === "missing" || result === "invalid") {
    res.status(401).json({ message: "Contraseña incorrecta." });
    return;
  }
  const pool = getPool();
  if (pool) await clearUserData(pool, email);
  res.json({ ok: true });
}

export async function passwordChange(req: Request, res: Response) {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const currentPassword = String(req.body?.currentPassword ?? "");
  const newPassword = String(req.body?.newPassword ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ message: "Sesión sin correo válido." });
    return;
  }
  if (!passwordIsValid(newPassword)) {
    res.status(400).json({ message: "La nueva contraseña no es válida." });
    return;
  }
  const result = await changePassword({ email, currentPassword, newPassword });
  if (result === "missing") {
    res.status(404).json({ message: "No encontramos tu cuenta." });
    return;
  }
  if (result === "invalid") {
    res.status(401).json({ message: "Contraseña actual incorrecta." });
    return;
  }
  res.json({ ok: true });
}

export async function deleteStart(req: Request, res: Response) {
  try {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ message: "Sesión sin correo válido." });
      return;
    }
    const code = makeCode();
    const result = await startAccountDelete({ email, code });
    if (result === "missing") {
      res.status(404).json({ message: "No encontramos tu cuenta." });
      return;
    }
    await sendVerificationCode({ email, name: result.name, code, purpose: "delete" });
    res.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo enviar el código.";
    res.status(502).json({ message });
  }
}

export async function deleteConfirm(req: Request, res: Response) {
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const code = String(req.body?.code ?? "").trim();
  const result = await confirmAccountDelete(email, code);
  if (result === "missing") {
    res.status(404).json({ message: "Empieza de nuevo el borrado de cuenta." });
    return;
  }
  if (result === "expired") {
    res.status(400).json({ message: "Ese código ya venció. Pide otro." });
    return;
  }
  if (result === "invalid") {
    res.status(400).json({ message: "Ese código no es." });
    return;
  }
  res.json({ ok: true });
}
