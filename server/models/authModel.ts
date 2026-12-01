import crypto from "node:crypto";
import { promisify } from "node:util";
import {
  mutateStore,
  readStore,
  type AdminCredentialRecord,
  type AdminRole,
} from "./storeModel.ts";
import { isSupabaseConfigured, supabaseRepository } from "./supabaseAdapter.ts";

const scryptAsync = promisify(crypto.scrypt);

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32);
const TOKEN_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const revokedTokenIds = new Map<string, number>();

export interface AdminSessionPayload {
  jti: string;
  email: string;
  fullName: string;
  role: AdminRole;
  iat: number;
  exp: number;
}

export interface PublicAdminAccount {
  id: string;
  fullName: string;
  email: string;
  role: AdminRole;
  createdAt: string;
}

export type AuthMode = "claim" | "login" | "passcode";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES: ReadonlySet<AdminRole> = new Set(["super_admin", "admin"]);

function getSigningKey(): Buffer {
  const envSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (envSecret) {
    return crypto.createHash("sha256").update(envSecret).digest();
  }
  return EPHEMERAL_SESSION_SECRET;
}

function getEnvPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() ?? "";
}

function cleanupRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokenIds.entries()) {
    if (exp <= now) {
      revokedTokenIds.delete(jti);
    }
  }
}

function toPublicAdmin(record: AdminCredentialRecord): PublicAdminAccount {
  return {
    id: record.id,
    fullName: record.fullName,
    email: record.email,
    role: record.role,
    createdAt: record.claimedAt,
  };
}

async function readAllAdmins(): Promise<AdminCredentialRecord[]> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.listAdmins();
  }
  const store = await readStore();
  return store.admins;
}

async function findAdminByEmail(email: string): Promise<AdminCredentialRecord | null> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.findAdminByEmail(email);
  }
  const store = await readStore();
  return store.admins.find((item) => item.email.toLowerCase() === email.trim().toLowerCase()) ?? null;
}

async function hashPassword(password: string, saltHex?: string): Promise<{ salt: string; hash: string }> {
  const salt = saltHex ?? crypto.randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return { salt, hash: derived.toString("hex") };
}

async function verifyScryptPassword(password: string, salt: string, expectedHashHex: string): Promise<boolean> {
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const expected = Buffer.from(expectedHashHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash("sha256").update(a).digest();
  const digestB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export async function getAuthMode(): Promise<{ mode: AuthMode; configuredEmail: string | null }> {
  const admins = await readAllAdmins();
  const envPasscode = getEnvPasscode();

  if (admins.length === 0) {
    return envPasscode
      ? { mode: "passcode", configuredEmail: null }
      : { mode: "claim", configuredEmail: null };
  }

  return {
    mode: "login",
    configuredEmail: admins.length === 1 ? admins[0].email : null,
  };
}

export async function claimInitialAdmin(
  fullName: string,
  email: string,
  password: string,
): Promise<
  { ok: true; admin: PublicAdminAccount } | { ok: false; status: number; message: string }
> {
  const envPasscode = getEnvPasscode();
  if (envPasscode) {
    return {
      ok: false,
      status: 409,
      message: "Admin authentication is already configured by server environment settings.",
    };
  }

  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = fullName.trim() || "Primary Administrator";
  const { salt, hash } = await hashPassword(password);
  const record: AdminCredentialRecord = {
    id: `adm-${crypto.randomUUID().slice(0, 8)}`,
    fullName: cleanName,
    email: normalizedEmail,
    role: "super_admin",
    salt,
    hash,
    claimedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const existing = await supabaseRepository.listAdmins();
    if (existing.length > 0) {
      return {
        ok: false,
        status: 409,
        message: "An administrator account has already been claimed.",
      };
    }
    const created = await supabaseRepository.createAdmin(record);
    if (!created.ok) {
      return {
        ok: false,
        status: 409,
        message: "An administrator account has already been claimed.",
      };
    }
    return { ok: true, admin: toPublicAdmin(created.admin) };
  }

  return mutateStore((store) => {
    if (store.admins.length > 0) {
      return {
        ok: false as const,
        status: 409,
        message: "An administrator account has already been claimed.",
      };
    }
    store.admins.push(record);
    return { ok: true as const, admin: toPublicAdmin(record) };
  });
}

export async function verifyAdminCredentials(
  email: string,
  password: string,
): Promise<
  { ok: true; email: string; fullName: string; role: AdminRole } | { ok: false; status: number; message: string }
> {
  const normalizedEmail = email.trim().toLowerCase();
  const admin = await findAdminByEmail(normalizedEmail);

  if (admin) {
    const passwordMatches = await verifyScryptPassword(password, admin.salt, admin.hash);
    if (passwordMatches) {
      return { ok: true, email: admin.email, fullName: admin.fullName, role: admin.role };
    }
  }

  const envPasscode = getEnvPasscode();
  if (envPasscode && constantTimeCompareStrings(password, envPasscode)) {
    return {
      ok: true,
      email: admin?.email ?? normalizedEmail,
      fullName: admin?.fullName ?? "Administrator",
      role: admin?.role ?? "super_admin",
    };
  }

  if (!admin && !envPasscode) {
    const all = await readAllAdmins();
    if (all.length === 0) {
      return {
        ok: false,
        status: 409,
        message: "No administrator account exists yet. Complete first-run setup first.",
      };
    }
  }

  return { ok: false, status: 401, message: "Invalid administrator email or password." };
}

export function issueSessionToken(admin: {
  email: string;
  fullName: string;
  role: AdminRole;
}): { token: string; payload: AdminSessionPayload } {
  const now = Date.now();
  const payload: AdminSessionPayload = {
    jti: crypto.randomUUID(),
    email: admin.email,
    fullName: admin.fullName,
    role: admin.role,
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSigningKey())
    .update(encoded)
    .digest("base64url");
  return { token: `${encoded}.${signature}`, payload };
}

export function verifySessionToken(token: string): AdminSessionPayload | null {
  cleanupRevokedTokens();
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningKey())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as AdminSessionPayload;
    if (
      !decoded ||
      typeof decoded.jti !== "string" ||
      typeof decoded.email !== "string" ||
      !VALID_ROLES.has(decoded.role) ||
      typeof decoded.exp !== "number"
    ) {
      return null;
    }
    if (decoded.exp <= Date.now() || revokedTokenIds.has(decoded.jti)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function revokeSessionToken(payload: AdminSessionPayload): void {
  revokedTokenIds.set(payload.jti, payload.exp);
}

export async function listAdminAccounts(): Promise<PublicAdminAccount[]> {
  const admins = await readAllAdmins();
  return admins.map(toPublicAdmin);
}

export function validateAdminAccountInput(
  raw: unknown,
  requirePassword: boolean,
):
  | { ok: true; data: { fullName: string; email: string; role: AdminRole; password?: string } }
  | { ok: false; message: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Request body must be a JSON object." };
  }
  const body = raw as Record<string, unknown>;
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const role = body.role as AdminRole;
  const password = typeof body.password === "string" ? body.password : "";

  if (fullName.length < 2 || fullName.length > 100) {
    return { ok: false, message: "Full name must be between 2 and 100 characters." };
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 160) {
    return { ok: false, message: "Enter a valid administrator email address." };
  }
  if (!VALID_ROLES.has(role)) {
    return { ok: false, message: "Select a valid administrator role." };
  }
  if (requirePassword || password.length > 0) {
    if (password.length < 8 || password.length > 128) {
      return { ok: false, message: "Password must be between 8 and 128 characters." };
    }
  }

  return {
    ok: true,
    data: {
      fullName,
      email,
      role,
      password: password.length > 0 ? password : undefined,
    },
  };
}

export async function createAdminAccount(input: {
  fullName: string;
  email: string;
  role: AdminRole;
  password: string;
}): Promise<
  { ok: true; admin: PublicAdminAccount } | { ok: false; status: number; message: string }
> {
  const existing = await findAdminByEmail(input.email);
  if (existing) {
    return { ok: false, status: 409, message: "An administrator with this email already exists." };
  }

  const { salt, hash } = await hashPassword(input.password);
  const record: AdminCredentialRecord = {
    id: `adm-${crypto.randomUUID().slice(0, 8)}`,
    fullName: input.fullName,
    email: input.email,
    role: input.role,
    salt,
    hash,
    claimedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const result = await supabaseRepository.createAdmin(record);
    if (!result.ok) {
      return { ok: false, status: 409, message: "An administrator with this email already exists." };
    }
    return { ok: true, admin: toPublicAdmin(result.admin) };
  }

  return mutateStore((store) => {
    if (store.admins.some((item) => item.email.toLowerCase() === input.email.toLowerCase())) {
      return {
        ok: false as const,
        status: 409,
        message: "An administrator with this email already exists.",
      };
    }
    store.admins.push(record);
    return { ok: true as const, admin: toPublicAdmin(record) };
  });
}

export async function updateAdminAccount(
  id: string,
  input: { fullName: string; email: string; role: AdminRole; password?: string },
): Promise<
  { ok: true; admin: PublicAdminAccount } | { ok: false; status: number; message: string }
> {
  const allAdmins = await readAllAdmins();
  const target = allAdmins.find((item) => item.id === id);
  if (!target) {
    return { ok: false, status: 404, message: "Administrator account not found." };
  }

  const emailTaken = allAdmins.some(
    (item) => item.id !== id && item.email.toLowerCase() === input.email.toLowerCase(),
  );
  if (emailTaken) {
    return { ok: false, status: 409, message: "Another administrator already uses this email." };
  }

  const superAdmins = allAdmins.filter((item) => item.role === "super_admin");
  if (target.role === "super_admin" && input.role !== "super_admin" && superAdmins.length <= 1) {
    return {
      ok: false,
      status: 400,
      message: "At least one Super Admin account must remain.",
    };
  }

  const creds = input.password ? await hashPassword(input.password) : undefined;

  if (isSupabaseConfigured()) {
    const updated = await supabaseRepository.updateAdmin({
      id,
      fullName: input.fullName,
      email: input.email,
      role: input.role,
      salt: creds?.salt,
      hash: creds?.hash,
    });
    if (!updated.ok) {
      return { ok: false, status: 409, message: "Another administrator already uses this email." };
    }
    if (!updated.admin) {
      return { ok: false, status: 404, message: "Administrator account not found." };
    }
    return { ok: true, admin: toPublicAdmin(updated.admin) };
  }

  return mutateStore((store) => {
    const idx = store.admins.findIndex((item) => item.id === id);
    if (idx === -1) {
      return { ok: false as const, status: 404, message: "Administrator account not found." };
    }
    const updated: AdminCredentialRecord = {
      ...store.admins[idx],
      fullName: input.fullName,
      email: input.email,
      role: input.role,
      salt: creds?.salt ?? store.admins[idx].salt,
      hash: creds?.hash ?? store.admins[idx].hash,
    };
    store.admins[idx] = updated;
    return { ok: true as const, admin: toPublicAdmin(updated) };
  });
}

export async function deleteAdminAccount(
  id: string,
  actorEmail: string,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const allAdmins = await readAllAdmins();
  const target = allAdmins.find((item) => item.id === id);
  if (!target) {
    return { ok: false, status: 404, message: "Administrator account not found." };
  }
  if (target.email.toLowerCase() === actorEmail.toLowerCase()) {
    return {
      ok: false,
      status: 400,
      message: "You cannot delete the account you are currently signed in with.",
    };
  }
  if (allAdmins.length <= 1) {
    return { ok: false, status: 400, message: "At least one administrator account must remain." };
  }

  if (isSupabaseConfigured()) {
    const deleted = await supabaseRepository.deleteAdmin(id);
    if (!deleted) {
      return { ok: false, status: 404, message: "Administrator account not found." };
    }
    return { ok: true };
  }

  return mutateStore((store) => {
    const before = store.admins.length;
    store.admins = store.admins.filter((item) => item.id !== id);
    if (store.admins.length === before) {
      return { ok: false as const, status: 404, message: "Administrator account not found." };
    }
    return { ok: true as const };
  });
}
