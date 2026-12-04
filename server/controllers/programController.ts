import type { Request, Response } from "express";
import {
  createCourseRecord,
  createProgramRecord,
  deleteCourseRecord,
  deleteProgramRecord,
  getAllPrograms,
  getPublicCatalog,
  getSaseConfig,
  listProgramAuditLogs,
  listProgramCourses,
  listRecentAssessments,
  submitStudentAssessment,
  updateCourseRecord,
  updateProgramRecord,
  updateSaseConfig,
  upsertProgramScoreRule,
  validateAssessmentInput,
  validateCourseInput,
  validateProgramInput,
  validateSaseInput,
  validateScoreRuleInput,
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

export async function evaluatePublicAssessment(req: Request, res: Response): Promise<void> {
  const validation = validateAssessmentInput(req.body);
  if (!validation.ok) {
    res.status(400).json({ message: validation.message });
    return;
  }
  try {
    const result = await submitStudentAssessment(validation.data);
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to evaluate scores.") });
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

export async function listAdminProgramCourses(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
  if (!id) {
    res.status(400).json({ message: "Program ID is required." });
    return;
  }
  try {
    const courses = await listProgramCourses(id);
    res.json({ courses });
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to load courses.") });
  }
}

export async function createAdminProgramCourse(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
  if (!id) {
    res.status(400).json({ message: "Program ID is required." });
    return;
  }
  const validation = validateCourseInput(req.body);
  if (!validation.ok) {
    res.status(400).json({ message: validation.message });
    return;
  }
  try {
    const course = await createCourseRecord(id, validation.data);
    res.status(201).json({ course });
  } catch (err) {
    const message = getSafeErrorMessage(err, "Unable to add course.");
    const status = message.includes("already exists") ? 409 : message.includes("not found") ? 404 : 500;
    res.status(status).json({ message });
  }
}

export async function updateAdminProgramCourse(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
  const courseId = typeof req.params.courseId === "string" ? req.params.courseId.trim() : "";
  if (!id || !courseId) {
    res.status(400).json({ message: "Program ID and course ID are required." });
    return;
  }
  const validation = validateCourseInput(req.body);
  if (!validation.ok) {
    res.status(400).json({ message: validation.message });
    return;
  }
  try {
    const course = await updateCourseRecord(id, courseId, validation.data);
    if (!course) {
      res.status(404).json({ message: "Course not found." });
      return;
    }
    res.json({ course });
  } catch (err) {
    const message = getSafeErrorMessage(err, "Unable to update course.");
    const status = message.includes("already exists") ? 409 : 500;
    res.status(status).json({ message });
  }
}

export async function deleteAdminProgramCourse(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
  const courseId = typeof req.params.courseId === "string" ? req.params.courseId.trim() : "";
  if (!id || !courseId) {
    res.status(400).json({ message: "Program ID and course ID are required." });
    return;
  }
  try {
    const deleted = await deleteCourseRecord(id, courseId);
    if (!deleted) {
      res.status(404).json({ message: "Course not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to remove course.") });
  }
}

export async function updateAdminProgramScoreRule(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
  if (!id) {
    res.status(400).json({ message: "Program ID is required." });
    return;
  }
  const validation = validateScoreRuleInput(req.body);
  if (!validation.ok) {
    res.status(400).json({ message: validation.message });
    return;
  }
  try {
    const scoreRule = await upsertProgramScoreRule(id, validation.data);
    res.json({ scoreRule });
  } catch (err) {
    const message = getSafeErrorMessage(err, "Unable to update program score rules.");
    const status = message.includes("not found") ? 404 : 500;
    res.status(status).json({ message });
  }
}

export async function listAdminAuditLogs(_req: Request, res: Response): Promise<void> {
  try {
    const auditLogs = await listProgramAuditLogs();
    res.json({ auditLogs });
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to load audit log.") });
  }
}

export async function listAdminAssessments(_req: Request, res: Response): Promise<void> {
  try {
    const assessments = await listRecentAssessments();
    res.json({ assessments });
  } catch (err) {
    res.status(500).json({ message: getSafeErrorMessage(err, "Unable to load assessments.") });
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
