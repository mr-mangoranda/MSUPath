import type { Response } from "express";
import {
  createAdminAccount,
  deleteAdminAccount,
  listAdminAccounts,
  updateAdminAccount,
  validateAdminAccountInput,
} from "../models/authModel.ts";
import type { AuthenticatedRequest } from "./authController.ts";

function getSafeErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export async function listAdminUsers(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const admins = await listAdminAccounts();
    res.json({ admins });
  } catch (err) {
    res
      .status(500)
      .json({ message: getSafeErrorMessage(err, "Unable to load administrator accounts.") });
  }
}

export async function createAdminUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  const validation = validateAdminAccountInput(req.body, true);
  if (!validation.ok) {
    res.status(400).json({ message: validation.message });
    return;
  }

  try {
    const result = await createAdminAccount({
      fullName: validation.data.fullName,
      email: validation.data.email,
      role: validation.data.role,
      password: validation.data.password!,
    });
    if (!result.ok) {
      res.status(result.status).json({ message: result.message });
      return;
    }
    res.status(201).json({ admin: result.admin });
  } catch (err) {
    res
      .status(500)
      .json({ message: getSafeErrorMessage(err, "Unable to create administrator account.") });
  }
}

export async function updateAdminUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
  if (!id) {
    res.status(400).json({ message: "Administrator ID is required." });
    return;
  }

  const validation = validateAdminAccountInput(req.body, false);
  if (!validation.ok) {
    res.status(400).json({ message: validation.message });
    return;
  }

  try {
    const result = await updateAdminAccount(id, validation.data);
    if (!result.ok) {
      res.status(result.status).json({ message: result.message });
      return;
    }
    res.json({ admin: result.admin });
  } catch (err) {
    res
      .status(500)
      .json({ message: getSafeErrorMessage(err, "Unable to update administrator account.") });
  }
}

export async function deleteAdminUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
  if (!id) {
    res.status(400).json({ message: "Administrator ID is required." });
    return;
  }

  const actorEmail = req.adminSession?.email ?? "";
  try {
    const result = await deleteAdminAccount(id, actorEmail);
    if (!result.ok) {
      res.status(result.status).json({ message: result.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res
      .status(500)
      .json({ message: getSafeErrorMessage(err, "Unable to delete administrator account.") });
  }
}
