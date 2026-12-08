import bcrypt from "bcryptjs";
import { createHash, randomInt } from "node:crypto";
import mysql from "mysql2/promise";
import { clearUserData, ensureUserDataTables } from "../data/userData.js";

export type PendingSignUp = {
  name: string;
  email: string;
  birthDate: string;
  passwordHash: string;
  codeHash: string;
  expiresAt: number;
};

export type Account = {
  name: string;
  email: string;
  birthDate: string;
  passwordHash?: string;
  phone?: string | null;
  avatarUri?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  topSize?: string | null;
  pantsSize?: string | null;
  shoeSize?: string | null;
  dressPreference?: "mujer" | "hombre" | "indistinto" | null;
  budgetTier?: "economico" | "medio" | "alto" | null;
  tokens?: number;
  shopTextUses?: number;
  shopPhotoUses?: number;
  onboarded?: boolean;
  provider?: string;
};

export type DressPreference = "mujer" | "hombre" | "indistinto";
export type BudgetTier = "economico" | "medio" | "alto";

export type FullProfile = {
  name: string;
  email: string;
  birthDate: string;
  phone?: string | null;
  avatarUri?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  topSize?: string | null;
  pantsSize?: string | null;
  shoeSize?: string | null;
  dressPreference?: DressPreference | null;
  budgetTier?: BudgetTier | null;
  tokens: number;
  onboarded: boolean;
  provider: string;
};

function normalizeDressPreference(value: unknown): DressPreference | null {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "mujer" || raw === "hombre" || raw === "indistinto") return raw;
  return null;
}

function normalizeBudgetTier(value: unknown): BudgetTier | null {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "economico" || raw === "medio" || raw === "alto") return raw;
  return null;
}

const pending = new Map<string, PendingSignUp>();
const accounts = new Map<string, Account & { passwordHash: string }>();
const pendingEmailChanges = new Map<
  string,
  { currentEmail: string; newEmail: string; name: string; codeHash: string; expiresAt: number }
>();
const pendingAccountDeletes = new Map<
  string,
  { email: string; name: string; codeHash: string; expiresAt: number }
>();
let pool: mysql.Pool | null = null;

function toIsoDate(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const raw = String(value ?? "");
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw);
  if (match) return match[1];
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return raw;
}

function mysqlPoolOptions(): mysql.PoolOptions {
  const sslEnabled = ["1", "true", "yes", "require"].includes(
    String(process.env.MYSQL_SSL ?? "").trim().toLowerCase(),
  );
  return {
    host: process.env.MYSQL_HOST ?? "localhost",
    port: Number(process.env.MYSQL_PORT ?? 3306),
    user: process.env.MYSQL_USER ?? "root",
    password: process.env.MYSQL_PASSWORD ?? "",
    database: process.env.MYSQL_DATABASE ?? "dovane",
    connectionLimit: Number(process.env.MYSQL_POOL_SIZE ?? 4),
    waitForConnections: true,
    enableKeepAlive: true,
    ...(sslEnabled
      ? {
          ssl: {
            // TiDB Cloud / managed MySQL usan certificado gestionado.
            rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED !== "false",
          },
        }
      : {}),
  };
}

export async function initStore() {
  try {
    const next = mysql.createPool(mysqlPoolOptions());
    await next.query("SELECT 1");
    await next.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(80) NOT NULL,
        email VARCHAR(190) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        birth_date DATE NOT NULL,
        provider VARCHAR(20) NOT NULL DEFAULT 'email',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await next.query(`
      CREATE TABLE IF NOT EXISTS email_verifications (
        email VARCHAR(190) PRIMARY KEY,
        name VARCHAR(80) NOT NULL,
        birth_date DATE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        code_hash CHAR(64) NOT NULL,
        expires_at DATETIME NOT NULL
      )
    `);
    await ensureUserDataTables(next);
    pool = next;
    const where = process.env.MYSQL_HOST ?? "localhost";
    console.log(`MySQL listo (${where})`);
  } catch (error) {
    pool = null;
    const message = error instanceof Error ? error.message : "sin detalle";
    console.warn(`MySQL no disponible (${message}). Las cuentas viven en memoria mientras la API siga abierta.`);
  }
}

export function getPool() {
  return pool;
}

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

export function makeCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export async function savePending(input: {
  name: string;
  email: string;
  birthDate: string;
  password: string;
  code: string;
}) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  const codeHash = hashCode(input.code);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  if (pool) {
    await pool.query(
      `INSERT INTO email_verifications (email, name, birth_date, password_hash, code_hash, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         birth_date = VALUES(birth_date),
         password_hash = VALUES(password_hash),
         code_hash = VALUES(code_hash),
         expires_at = VALUES(expires_at)`,
      [input.email, input.name, input.birthDate, passwordHash, codeHash, expiresAt],
    );
    return;
  }

  pending.set(input.email, {
    name: input.name,
    email: input.email,
    birthDate: input.birthDate,
    passwordHash,
    codeHash,
    expiresAt: expiresAt.getTime(),
  });
}

export async function emailExists(email: string) {
  if (pool) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);
    return rows.length > 0;
  }
  return accounts.has(email);
}

export async function refreshCode(email: string, code: string): Promise<string | null> {
  const codeHash = hashCode(code);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  if (pool) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT name FROM email_verifications WHERE email = ? LIMIT 1",
      [email],
    );
    if (!rows[0]) return null;
    await pool.query("UPDATE email_verifications SET code_hash = ?, expires_at = ? WHERE email = ?", [
      codeHash,
      expiresAt,
      email,
    ]);
    return String(rows[0].name);
  }

  const current = pending.get(email);
  if (!current) return null;
  current.codeHash = codeHash;
  current.expiresAt = expiresAt.getTime();
  return current.name;
}

export async function verifyAndCreate(email: string, code: string): Promise<Account | "missing" | "expired" | "invalid"> {
  const codeHash = hashCode(code);

  if (pool) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT name, birth_date, password_hash, code_hash, expires_at FROM email_verifications WHERE email = ? LIMIT 1",
      [email],
    );
    const row = rows[0];
    if (!row) return "missing";
    if (new Date(row.expires_at).getTime() < Date.now()) return "expired";
    if (row.code_hash !== codeHash) return "invalid";

    await pool.query(
      `INSERT INTO users (name, email, password_hash, birth_date, provider, tokens)
       VALUES (?, ?, ?, ?, 'email', 84)
       ON DUPLICATE KEY UPDATE name = VALUES(name), password_hash = VALUES(password_hash), birth_date = VALUES(birth_date)`,
      [row.name, email, row.password_hash, row.birth_date],
    );
    await pool.query("DELETE FROM email_verifications WHERE email = ?", [email]);
    return { name: String(row.name), email, birthDate: toIsoDate(row.birth_date) };
  }

  const current = pending.get(email);
  if (!current) return "missing";
  if (current.expiresAt < Date.now()) return "expired";
  if (current.codeHash !== codeHash) return "invalid";
  const account = {
    name: current.name,
    email,
    birthDate: current.birthDate,
    passwordHash: current.passwordHash,
  };
  accounts.set(email, account);
  pending.delete(email);
  return account;
}

function mapUserRow(email: string, row: mysql.RowDataPacket): FullProfile {
  return {
    name: String(row.name),
    email,
    birthDate: toIsoDate(row.birth_date),
    phone: row.phone ? String(row.phone) : null,
    avatarUri: row.avatar_uri ? String(row.avatar_uri) : null,
    heightCm: row.height_cm != null ? Number(row.height_cm) : null,
    weightKg: row.weight_kg != null ? Number(row.weight_kg) : null,
    topSize: row.top_size ? String(row.top_size) : null,
    pantsSize: row.pants_size ? String(row.pants_size) : null,
    shoeSize: row.shoe_size ? String(row.shoe_size) : null,
    dressPreference: normalizeDressPreference(row.dress_preference),
    budgetTier: normalizeBudgetTier(row.budget_tier),
    tokens: Number(row.tokens ?? 84),
    onboarded: Boolean(row.onboarded),
    provider: String(row.provider ?? "email"),
  };
}

export async function loginWithEmail(
  email: string,
  password: string,
): Promise<(Account & FullProfile) | "missing" | "invalid"> {
  if (pool) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT name, birth_date, password_hash, phone, avatar_uri, height_cm, weight_kg,
              top_size, pants_size, shoe_size, dress_preference, budget_tier, tokens, onboarded, provider
       FROM users WHERE email = ? LIMIT 1`,
      [email],
    );
    const row = rows[0];
    if (!row) return "missing";
    const ok = await bcrypt.compare(password, String(row.password_hash));
    if (!ok) return "invalid";
    return mapUserRow(email, row);
  }

  const current = accounts.get(email);
  if (!current) return "missing";
  const ok = await bcrypt.compare(password, current.passwordHash);
  if (!ok) return "invalid";
  return {
    name: current.name,
    email: current.email,
    birthDate: current.birthDate,
    phone: current.phone ?? null,
    avatarUri: current.avatarUri ?? null,
    heightCm: current.heightCm ?? null,
    weightKg: current.weightKg ?? null,
    topSize: current.topSize ?? null,
    pantsSize: current.pantsSize ?? null,
    shoeSize: current.shoeSize ?? null,
    dressPreference: current.dressPreference ?? null,
    budgetTier: current.budgetTier ?? null,
    tokens: current.tokens ?? 84,
    onboarded: Boolean(current.onboarded),
    provider: current.provider ?? "email",
  };
}

export async function getFullProfile(email: string): Promise<FullProfile | "missing"> {
  if (pool) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT name, birth_date, phone, avatar_uri, height_cm, weight_kg,
              top_size, pants_size, shoe_size, dress_preference, budget_tier, tokens, onboarded, provider
       FROM users WHERE email = ? LIMIT 1`,
      [email],
    );
    const row = rows[0];
    if (!row) return "missing";
    return mapUserRow(email, row);
  }
  const current = accounts.get(email);
  if (!current) return "missing";
  return {
    name: current.name,
    email: current.email,
    birthDate: current.birthDate,
    phone: current.phone ?? null,
    avatarUri: current.avatarUri ?? null,
    heightCm: current.heightCm ?? null,
    weightKg: current.weightKg ?? null,
    topSize: current.topSize ?? null,
    pantsSize: current.pantsSize ?? null,
    shoeSize: current.shoeSize ?? null,
    dressPreference: current.dressPreference ?? null,
    budgetTier: current.budgetTier ?? null,
    tokens: current.tokens ?? 84,
    onboarded: Boolean(current.onboarded),
    provider: current.provider ?? "email",
  };
}

export async function saveFullProfile(
  email: string,
  patch: Partial<{
    name: string;
    birthDate: string;
    phone: string | null;
    avatarUri: string | null;
    heightCm: number | null;
    weightKg: number | null;
    topSize: string | null;
    pantsSize: string | null;
    shoeSize: string | null;
    dressPreference: DressPreference | null;
    budgetTier: BudgetTier | null;
    tokens: number;
    onboarded: boolean;
  }>,
): Promise<FullProfile | "missing"> {
  if (pool) {
    const current = await getFullProfile(email);
    if (current === "missing") return "missing";
    const next = {
      name: patch.name?.trim() || current.name,
      birthDate: patch.birthDate || current.birthDate,
      phone: patch.phone !== undefined ? patch.phone : current.phone,
      avatarUri: patch.avatarUri !== undefined ? patch.avatarUri : current.avatarUri,
      heightCm: patch.heightCm !== undefined ? patch.heightCm : current.heightCm,
      weightKg: patch.weightKg !== undefined ? patch.weightKg : current.weightKg,
      topSize: patch.topSize !== undefined ? patch.topSize : current.topSize,
      pantsSize: patch.pantsSize !== undefined ? patch.pantsSize : current.pantsSize,
      shoeSize: patch.shoeSize !== undefined ? patch.shoeSize : current.shoeSize,
      dressPreference:
        patch.dressPreference !== undefined ? patch.dressPreference : current.dressPreference,
      budgetTier: patch.budgetTier !== undefined ? patch.budgetTier : current.budgetTier,
      tokens: patch.tokens !== undefined ? patch.tokens : current.tokens,
      onboarded: patch.onboarded !== undefined ? patch.onboarded : current.onboarded,
    };
    await pool.query(
      `UPDATE users SET
        name = ?, birth_date = ?, phone = ?, avatar_uri = ?,
        height_cm = ?, weight_kg = ?, top_size = ?, pants_size = ?, shoe_size = ?,
        dress_preference = ?, budget_tier = ?, tokens = ?, onboarded = ?
       WHERE email = ?`,
      [
        next.name,
        next.birthDate,
        next.phone,
        next.avatarUri,
        next.heightCm,
        next.weightKg,
        next.topSize,
        next.pantsSize,
        next.shoeSize,
        next.dressPreference,
        next.budgetTier,
        next.tokens,
        next.onboarded ? 1 : 0,
        email,
      ],
    );
    return { ...next, email, provider: current.provider };
  }

  const current = accounts.get(email);
  if (!current) return "missing";
  if (patch.name?.trim()) current.name = patch.name.trim();
  if (patch.birthDate) current.birthDate = patch.birthDate;
  if (patch.phone !== undefined) current.phone = patch.phone;
  if (patch.avatarUri !== undefined) current.avatarUri = patch.avatarUri;
  if (patch.heightCm !== undefined) current.heightCm = patch.heightCm;
  if (patch.weightKg !== undefined) current.weightKg = patch.weightKg;
  if (patch.topSize !== undefined) current.topSize = patch.topSize;
  if (patch.pantsSize !== undefined) current.pantsSize = patch.pantsSize;
  if (patch.shoeSize !== undefined) current.shoeSize = patch.shoeSize;
  if (patch.dressPreference !== undefined) current.dressPreference = patch.dressPreference;
  if (patch.budgetTier !== undefined) current.budgetTier = patch.budgetTier;
  if (patch.tokens !== undefined) current.tokens = patch.tokens;
  if (patch.onboarded !== undefined) current.onboarded = patch.onboarded;
  return getFullProfile(email) as Promise<FullProfile>;
}

/** Login / alta con Google (correo ya verificado). */
export async function upsertGoogleUser(input: {
  email: string;
  name: string;
  avatarUri?: string;
  birthDate?: string;
}): Promise<FullProfile> {
  const email = input.email.toLowerCase();
  const birthDate = input.birthDate || "2000-01-01";

  if (pool) {
    const existing = await getFullProfile(email);
    if (existing !== "missing") {
      if (input.avatarUri && !existing.avatarUri) {
        await saveFullProfile(email, { avatarUri: input.avatarUri, name: input.name || existing.name });
        return (await getFullProfile(email)) as FullProfile;
      }
      return existing;
    }
    const randomPass = await bcrypt.hash(`google:${email}:${Date.now()}`, 12);
    await pool.query(
      `INSERT INTO users (name, email, password_hash, birth_date, provider, avatar_uri, tokens, onboarded)
       VALUES (?, ?, ?, ?, 'google', ?, 84, 0)`,
      [input.name, email, randomPass, birthDate, input.avatarUri ?? null],
    );
    return (await getFullProfile(email)) as FullProfile;
  }

  const current = accounts.get(email);
  if (current) {
    return (await getFullProfile(email)) as FullProfile;
  }
  const passwordHash = await bcrypt.hash(`google:${email}:${Date.now()}`, 12);
  accounts.set(email, {
    name: input.name,
    email,
    birthDate,
    passwordHash,
    avatarUri: input.avatarUri,
    provider: "google",
    tokens: 84,
    onboarded: false,
  });
  return (await getFullProfile(email)) as FullProfile;
}

export async function updateProfile(
  email: string,
  patch: { name?: string; birthDate?: string },
): Promise<Account | "missing"> {
  if (pool) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT name, birth_date FROM users WHERE email = ? LIMIT 1",
      [email],
    );
    const row = rows[0];
    if (!row) return "missing";
    const nextName = patch.name?.trim() || String(row.name);
    const nextBirth = patch.birthDate || toIsoDate(row.birth_date);
    await pool.query("UPDATE users SET name = ?, birth_date = ? WHERE email = ?", [
      nextName,
      nextBirth,
      email,
    ]);
    return { name: nextName, email, birthDate: nextBirth };
  }

  const current = accounts.get(email);
  if (!current) return "missing";
  if (patch.name?.trim()) current.name = patch.name.trim();
  if (patch.birthDate) current.birthDate = patch.birthDate;
  return { name: current.name, email: current.email, birthDate: current.birthDate };
}

export async function startEmailChange(input: {
  currentEmail: string;
  password: string;
  newEmail: string;
  code: string;
}): Promise<{ ok: true; name: string } | "missing" | "invalid" | "taken" | "same"> {
  if (input.currentEmail === input.newEmail) return "same";
  if (await emailExists(input.newEmail)) return "taken";

  const account = await loginWithEmail(input.currentEmail, input.password);
  if (account === "missing") return "missing";
  if (account === "invalid") return "invalid";

  const codeHash = hashCode(input.code);
  const expiresAt = Date.now() + 15 * 60 * 1000;
  pendingEmailChanges.set(input.newEmail, {
    currentEmail: input.currentEmail,
    newEmail: input.newEmail,
    name: account.name,
    codeHash,
    expiresAt,
  });
  return { ok: true, name: account.name };
}

export async function confirmEmailChange(
  newEmail: string,
  code: string,
): Promise<Account | "missing" | "expired" | "invalid"> {
  const pendingChange = pendingEmailChanges.get(newEmail);
  if (!pendingChange) return "missing";
  if (pendingChange.expiresAt < Date.now()) return "expired";
  if (pendingChange.codeHash !== hashCode(code)) return "invalid";

  if (pool) {
    if (await emailExists(newEmail)) return "invalid";
    const [result] = await pool.query(
      "UPDATE users SET email = ? WHERE email = ?",
      [newEmail, pendingChange.currentEmail],
    );
    const affected = (result as mysql.ResultSetHeader).affectedRows;
    if (!affected) return "missing";
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT name, birth_date FROM users WHERE email = ? LIMIT 1",
      [newEmail],
    );
    pendingEmailChanges.delete(newEmail);
    const row = rows[0];
    if (!row) return "missing";
    return { name: String(row.name), email: newEmail, birthDate: toIsoDate(row.birth_date) };
  }

  const current = accounts.get(pendingChange.currentEmail);
  if (!current) return "missing";
  if (accounts.has(newEmail)) return "invalid";
  accounts.delete(pendingChange.currentEmail);
  const next = { ...current, email: newEmail };
  accounts.set(newEmail, next);
  pendingEmailChanges.delete(newEmail);
  return { name: next.name, email: newEmail, birthDate: next.birthDate };
}

export async function verifyPassword(
  email: string,
  password: string,
): Promise<{ ok: true; name: string } | "missing" | "invalid"> {
  const account = await loginWithEmail(email, password);
  if (account === "missing") return "missing";
  if (account === "invalid") return "invalid";
  return { ok: true, name: account.name };
}

export async function changePassword(input: {
  email: string;
  currentPassword: string;
  newPassword: string;
}): Promise<"ok" | "missing" | "invalid"> {
  const check = await loginWithEmail(input.email, input.currentPassword);
  if (check === "missing") return "missing";
  if (check === "invalid") return "invalid";

  const passwordHash = await bcrypt.hash(input.newPassword, 12);

  if (pool) {
    const [result] = await pool.query("UPDATE users SET password_hash = ? WHERE email = ?", [
      passwordHash,
      input.email,
    ]);
    const affected = (result as mysql.ResultSetHeader).affectedRows;
    if (!affected) return "missing";
    return "ok";
  }

  const current = accounts.get(input.email);
  if (!current) return "missing";
  accounts.set(input.email, { ...current, passwordHash });
  return "ok";
}

export async function startAccountDelete(input: {
  email: string;
  code: string;
}): Promise<{ ok: true; name: string } | "missing"> {
  if (pool) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT name FROM users WHERE email = ? LIMIT 1",
      [input.email],
    );
    const row = rows[0];
    if (!row) return "missing";
    pendingAccountDeletes.set(input.email, {
      email: input.email,
      name: String(row.name),
      codeHash: hashCode(input.code),
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
    return { ok: true, name: String(row.name) };
  }

  const current = accounts.get(input.email);
  if (!current) return "missing";
  pendingAccountDeletes.set(input.email, {
    email: input.email,
    name: current.name,
    codeHash: hashCode(input.code),
    expiresAt: Date.now() + 15 * 60 * 1000,
  });
  return { ok: true, name: current.name };
}

export async function confirmAccountDelete(
  email: string,
  code: string,
): Promise<"ok" | "missing" | "expired" | "invalid"> {
  const pending = pendingAccountDeletes.get(email);
  if (!pending) return "missing";
  if (pending.expiresAt < Date.now()) return "expired";
  if (pending.codeHash !== hashCode(code)) return "invalid";

  if (pool) {
    await clearUserData(pool, email);
    const [result] = await pool.query("DELETE FROM users WHERE email = ?", [email]);
    const affected = (result as mysql.ResultSetHeader).affectedRows;
    pendingAccountDeletes.delete(email);
    if (!affected) return "missing";
    return "ok";
  }

  if (!accounts.has(email)) return "missing";
  accounts.delete(email);
  pendingAccountDeletes.delete(email);
  return "ok";
}

export const TRIAL_TOKEN_GRANT = 84;

export type TrialAction = "scan" | "vane" | "shop_text" | "shop_photo";

const TRIAL_COST: Record<TrialAction, number> = {
  scan: 1,
  vane: 2,
  shop_text: 4,
  shop_photo: 8,
};

const TRIAL_SHOP_CAP: Partial<Record<TrialAction, number>> = {
  shop_text: 5,
  shop_photo: 1,
};

export type TrialSpendResult =
  | { ok: true; tokens: number }
  | {
      ok: false;
      code: "missing" | "trial_empty" | "trial_shop_text" | "trial_shop_photo";
      tokens: number;
    };

function trialBlockCode(action: TrialAction, tokens: number, textUses: number, photoUses: number) {
  if (action === "shop_text" && textUses >= 5) return "trial_shop_text" as const;
  if (action === "shop_photo" && photoUses >= 1) return "trial_shop_photo" as const;
  if (tokens < TRIAL_COST[action]) return "trial_empty" as const;
  return "trial_empty" as const;
}

export async function spendTrialAction(email: string, action: TrialAction): Promise<TrialSpendResult> {
  const cost = TRIAL_COST[action];
  const normalized = email.trim().toLowerCase();

  if (pool) {
    const textInc = action === "shop_text" ? 1 : 0;
    const photoInc = action === "shop_photo" ? 1 : 0;
    const [result] = await pool.query<mysql.ResultSetHeader>(
      `UPDATE users
       SET tokens = tokens - ?,
           shop_text_uses = shop_text_uses + ?,
           shop_photo_uses = shop_photo_uses + ?
       WHERE email = ?
         AND tokens >= ?
         AND shop_text_uses + ? <= 5
         AND shop_photo_uses + ? <= 1`,
      [cost, textInc, photoInc, normalized, cost, textInc, photoInc],
    );
    if (result.affectedRows > 0) {
      const [rows] = await pool.query<mysql.RowDataPacket[]>(
        "SELECT tokens FROM users WHERE email = ? LIMIT 1",
        [normalized],
      );
      return { ok: true, tokens: Number(rows[0]?.tokens ?? 0) };
    }
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT tokens, shop_text_uses, shop_photo_uses FROM users WHERE email = ? LIMIT 1",
      [normalized],
    );
    const row = rows[0];
    if (!row) return { ok: false, code: "missing", tokens: 0 };
    return {
      ok: false,
      code: trialBlockCode(
        action,
        Number(row.tokens ?? 0),
        Number(row.shop_text_uses ?? 0),
        Number(row.shop_photo_uses ?? 0),
      ),
      tokens: Number(row.tokens ?? 0),
    };
  }

  const current = accounts.get(normalized);
  if (!current) return { ok: false, code: "missing", tokens: 0 };
  const tokens = current.tokens ?? TRIAL_TOKEN_GRANT;
  const textUses = current.shopTextUses ?? 0;
  const photoUses = current.shopPhotoUses ?? 0;
  const cap = TRIAL_SHOP_CAP[action];
  const used = action === "shop_text" ? textUses : action === "shop_photo" ? photoUses : 0;
  if ((cap !== undefined && used >= cap) || tokens < cost) {
    return {
      ok: false,
      code: trialBlockCode(action, tokens, textUses, photoUses),
      tokens,
    };
  }
  current.tokens = tokens - cost;
  if (action === "shop_text") current.shopTextUses = textUses + 1;
  if (action === "shop_photo") current.shopPhotoUses = photoUses + 1;
  return { ok: true, tokens: current.tokens };
}

export async function refundTrialAction(email: string, action: TrialAction): Promise<number> {
  const cost = TRIAL_COST[action];
  const normalized = email.trim().toLowerCase();
  const textInc = action === "shop_text" ? 1 : 0;
  const photoInc = action === "shop_photo" ? 1 : 0;

  if (pool) {
    await pool.query(
      `UPDATE users
       SET tokens = LEAST(tokens + ?, ?),
           shop_text_uses = GREATEST(shop_text_uses - ?, 0),
           shop_photo_uses = GREATEST(shop_photo_uses - ?, 0)
       WHERE email = ?`,
      [cost, TRIAL_TOKEN_GRANT, textInc, photoInc, normalized],
    );
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT tokens FROM users WHERE email = ? LIMIT 1",
      [normalized],
    );
    return Number(rows[0]?.tokens ?? 0);
  }

  const current = accounts.get(normalized);
  if (!current) return 0;
  current.tokens = Math.min((current.tokens ?? 0) + cost, TRIAL_TOKEN_GRANT);
  if (action === "shop_text") current.shopTextUses = Math.max((current.shopTextUses ?? 0) - 1, 0);
  if (action === "shop_photo") current.shopPhotoUses = Math.max((current.shopPhotoUses ?? 0) - 1, 0);
  return current.tokens;
}

export function trialBlockMessage(code: string, tokens: number) {
  if (code === "trial_shop_text") {
    return "Ya usaste las 5 búsquedas de la prueba. Contacta al desarrollador.";
  }
  if (code === "trial_shop_photo") {
    return "Ya usaste la búsqueda con foto de la prueba. Contacta al desarrollador.";
  }
  if (tokens > 0) {
    return `No te alcanzan los tokens de prueba para esto. Te quedan ${tokens}. Contacta al desarrollador.`;
  }
  return "Se acabaron los tokens de prueba. Contacta al desarrollador.";
}
