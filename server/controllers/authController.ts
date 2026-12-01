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

function parseEmailPassword(body: unknown): {
  email: string;
  password: string;
} {
  if (!body || typeof body !== "object") {
    return { email: "", password: "" };
  }
  const record = body as Record<string, unknown>;
  const email = typeof record.email === "string" ? record.email.trim() : "";
  const password = typeof record.password === "string" ? record.password : "";
  return { email, password };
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
  } catch {
    res.status(500).json({ message: "Unable to determine administrator authentication status." });
  }
}

export async function claimAdmin(req: Request, res: Response): Promise<void> {
  const { email, password } = parseEmailPassword(req.body);
  const confirmPassword =
    req.body && typeof req.body === "object" && typeof (req.body as Record<string, unknown>).confirmPassword === "string"
      ? ((req.body as Record<string, unknown>).confirmPassword as string)
      : "";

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
    const result = await claimInitialAdmin(email, password);
    if (!result.ok) {
      res.status(result.status).json({ message: result.message });
      return;
    }

    const { token, payload } = issueSessionToken(result.email);
    res.status(201).json({
      token,
      admin: {
        email: payload.email,
        role: payload.role,
        expiresAt: new Date(payload.exp).toISOString(),
      },
    });
  } catch {
    res.status(500).json({ message: "Failed to initialize administrator account." });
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

    const { token, payload } = issueSessionToken(result.email);
    res.json({
      token,
      admin: {
        email: payload.email,
        role: payload.role,
        expiresAt: new Date(payload.exp).toISOString(),
      },
    });
  } catch {
    res.status(500).json({ message: "Authentication service error." });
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

export function getSession(req: AuthenticatedRequest, res: Response): void {
  const session = req.adminSession;
  if (!session) {
    res.status(401).json({ message: "Not authenticated." });
    return;
  }
  res.json({
    admin: {
      email: session.email,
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
