import type { NextFunction, Request, Response } from "express";
import {
  claimInitialAdmin,
  getAuthMode,
  issueSessionToken,
  revokeSessionToken,
  verifyAdminCredentials,
  verifySessionToken,
  type AdminSessionPayload,
} from "../models/authModel.ts";

export interface AuthenticatedRequest extends Request {
  adminSession?: AdminSessionPayload;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getSafeErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function parseEmailPassword(body: unknown): {
  fullName: string;
  email: string;
  password: string;
} {
  if (!body || typeof body !== "object") {
    return { fullName: "", email: "", password: "" };
  }
  const record = body as Record<string, unknown>;
  const fullName = typeof record.fullName === "string" ? record.fullName.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim() : "";
  const password = typeof record.password === "string" ? record.password : "";
  return { fullName, email, password };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token || null;
}

export async function getAuthStatus(_req: Request, res: Response): Promise<void> {
  try {
    const status = await getAuthMode();
    res.json(status);
  } catch (err) {
    res.status(500).json({
      message: getSafeErrorMessage(err, "Unable to determine administrator authentication status."),
    });
  }
}

export async function claimAdmin(req: Request, res: Response): Promise<void> {
  const { fullName, email, password } = parseEmailPassword(req.body);
  const confirmPassword =
    req.body &&
    typeof req.body === "object" &&
    typeof (req.body as Record<string, unknown>).confirmPassword === "string"
      ? ((req.body as Record<string, unknown>).confirmPassword as string)
      : "";

  if (fullName.length < 2 || fullName.length > 100) {
    res.status(400).json({ message: "Full name must be between 2 and 100 characters." });
    return;
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 160) {
    res.status(400).json({ message: "Enter a valid administrator email address." });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ message: "Password must be between 8 and 128 characters." });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ message: "Passwords do not match." });
    return;
  }

  try {
    const result = await claimInitialAdmin(fullName, email, password);
    if (!result.ok) {
      res.status(result.status).json({ message: result.message });
      return;
    }

    const { token, payload } = issueSessionToken({
      email: result.admin.email,
      fullName: result.admin.fullName,
      role: result.admin.role,
    });
    res.status(201).json({
      token,
      admin: {
        email: payload.email,
        fullName: payload.fullName,
        role: payload.role,
        expiresAt: new Date(payload.exp).toISOString(),
      },
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: getSafeErrorMessage(err, "Failed to initialize administrator account.") });
  }
}

export async function loginAdmin(req: Request, res: Response): Promise<void> {
  const { email, password } = parseEmailPassword(req.body);

  if (!EMAIL_PATTERN.test(email) || email.length > 160) {
    res.status(400).json({ message: "Enter a valid administrator email address." });
    return;
  }
  if (!password || password.length > 128) {
    res.status(400).json({ message: "Enter your administrator password or passcode." });
    return;
  }

  try {
    const result = await verifyAdminCredentials(email, password);
    if (!result.ok) {
      res.status(result.status).json({ message: result.message });
      return;
    }

    const { token, payload } = issueSessionToken({
      email: result.email,
      fullName: result.fullName,
      role: result.role,
    });
    res.json({
      token,
      admin: {
        email: payload.email,
        fullName: payload.fullName,
        role: payload.role,
        expiresAt: new Date(payload.exp).toISOString(),
      },
    });
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Authentication service error.") });
  }
}

export function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ message: "Administrator authentication required." });
    return;
  }
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ message: "Session expired or invalid. Please sign in again." });
    return;
  }
  req.adminSession = session;
  next();
}

export function requireSuperAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (req.adminSession?.role !== "super_admin") {
    res.status(403).json({
      message: "Only Super Admin accounts can create, edit, or delete administrator accounts.",
    });
    return;
  }
  next();
}

export function getSession(req: AuthenticatedRequest, res: Response): void {
  const session = req.adminSession;
  if (!session) {
    res.status(401).json({ message: "Not authenticated." });
    return;
  }
  res.json({
    admin: {
      email: session.email,
      fullName: session.fullName,
      role: session.role,
      expiresAt: new Date(session.exp).toISOString(),
    },
  });
}

export function logoutAdmin(req: AuthenticatedRequest, res: Response): void {
  if (req.adminSession) {
    revokeSessionToken(req.adminSession);
  }
  res.json({ ok: true });
}
