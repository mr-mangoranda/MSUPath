import type { Request, Response } from "express";
import {
  createProgramRecord,
  deleteProgramRecord,
  getAllPrograms,
  getPublicCatalog,
  getSaseConfig,
  updateProgramRecord,
  updateSaseConfig,
  validateProgramInput,
  validateSaseInput,
} from "../models/programModel.ts";

function getSafeErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export async function getPublicPrograms(_req: Request, res: Response): Promise<void> {
  try {
    const catalog = await getPublicCatalog();
    res.json(catalog);
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to load program catalog.") });
  }
}

export async function listAdminPrograms(_req: Request, res: Response): Promise<void> {
  try {
    const programs = await getAllPrograms();
    res.json({ programs });
  } catch (err) {
    res
      .status(500)
      .json({ message: getSafeErrorMessage(err, "Unable to load admin program catalog.") });
  }
}

export async function createAdminProgram(req: Request, res: Response): Promise<void> {
  const validation = validateProgramInput(req.body);
  if (!validation.ok) {
    res.status(400).json({ message: validation.message });
    return;
  }
  try {
    const program = await createProgramRecord(validation.data);
    res.status(201).json({ program });
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to create program.") });
  }
}

export async function updateAdminProgram(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
  if (!id) {
    res.status(400).json({ message: "Program ID is required." });
    return;
  }
  const validation = validateProgramInput(req.body);
  if (!validation.ok) {
    res.status(400).json({ message: validation.message });
    return;
  }
  try {
    const program = await updateProgramRecord(id, validation.data);
    if (!program) {
      res.status(404).json({ message: "Program not found." });
      return;
    }
    res.json({ program });
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to update program.") });
  }
}

export async function deleteAdminProgram(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
  if (!id) {
    res.status(400).json({ message: "Program ID is required." });
    return;
  }
  try {
    const deleted = await deleteProgramRecord(id);
    if (!deleted) {
      res.status(404).json({ message: "Program not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to delete program.") });
  }
}

export async function getAdminSaseSettings(_req: Request, res: Response): Promise<void> {
  try {
    const saseConfig = await getSaseConfig();
    res.json({ saseConfig });
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to load SASE settings.") });
  }
}

export async function updateAdminSaseSettings(req: Request, res: Response): Promise<void> {
  const validation = validateSaseInput(req.body);
  if (!validation.ok) {
    res.status(400).json({ message: validation.message });
    return;
  }
  try {
    const saseConfig = await updateSaseConfig(validation.data);
    res.json({ saseConfig });
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to update SASE settings.") });
  }
}
