import crypto from "node:crypto";
import { promisify } from "node:util";
import { mutateStore, readStore, type AdminCredentialRecord } from "./storeModel.ts";
import { isSupabaseConfigured, supabaseRepository } from "./supabaseAdapter.ts";

const scryptAsync = promisify(crypto.scrypt);

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32);
const TOKEN_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const revokedTokenIds = new Map<string, number>();

export interface AdminSessionPayload {
  jti: string;
  email: string;
  role: "admin";
  iat: number;
  exp: number;
}

export type AuthMode = "claim" | "login" | "passcode";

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

async function readStoredAdmin(): Promise<AdminCredentialRecord | null> {
  if (isSupabaseConfigured()) {
    return supabaseRepository.getAdmin();
  }
  const store = await readStore();
  return store.admin;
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
  const envPasscode = getEnvPasscode();
  if (envPasscode) {
    return { mode: "passcode", configuredEmail: null };
  }
  const admin = await readStoredAdmin();
  if (!admin) {
    return { mode: "claim", configuredEmail: null };
  }
  return { mode: "login", configuredEmail: admin.email };
}

export async function claimInitialAdmin(
  email: string,
  password: string,
): Promise<{ ok: true; email: string } | { ok: false; status: number; message: string }> {
  const envPasscode = getEnvPasscode();
  if (envPasscode) {
    return {
      ok: false,
      status: 409,
      message: "Admin authentication is already configured by server environment settings.",
    };
  }

  const { salt, hash } = await hashPassword(password);
  const record: AdminCredentialRecord = {
    email,
    salt,
    hash,
    claimedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const inserted = await supabaseRepository.claimAdmin(record);
    if (!inserted) {
      return {
        ok: false,
        status: 409,
        message: "An administrator account has already been claimed.",
      };
    }
    return { ok: true, email };
  }

  return mutateStore((store) => {
    if (store.admin) {
      return {
        ok: false as const,
        status: 409,
        message: "An administrator account has already been claimed.",
      };
    }
    store.admin = record;
    return { ok: true as const, email };
  });
}

export async function verifyAdminCredentials(
  email: string,
  password: string,
): Promise<{ ok: true; email: string } | { ok: false; status: number; message: string }> {
  const envPasscode = getEnvPasscode();
  if (envPasscode) {
    const valid = constantTimeCompareStrings(password, envPasscode);
    if (!valid) {
      return { ok: false, status: 401, message: "Invalid administrator email or passcode." };
    }
    return { ok: true, email };
  }

  const admin = await readStoredAdmin();
  if (!admin) {
    return {
      ok: false,
      status: 409,
      message: "No administrator account exists yet. Complete first-run setup first.",
    };
  }

  const emailMatches = admin.email.toLowerCase() === email.toLowerCase();
  const passwordMatches = await verifyScryptPassword(password, admin.salt, admin.hash);

  if (!emailMatches || !passwordMatches) {
    return { ok: false, status: 401, message: "Invalid administrator email or password." };
  }

  return { ok: true, email: admin.email };
}

export function issueSessionToken(email: string): { token: string; payload: AdminSessionPayload } {
  const now = Date.now();
  const payload: AdminSessionPayload = {
    jti: crypto.randomUUID(),
    email,
    role: "admin",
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
      decoded.role !== "admin" ||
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
