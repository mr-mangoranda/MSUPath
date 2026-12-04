import { Router } from "express";
import {
  createAdminUser,
  deleteAdminUser,
  listAdminUsers,
  updateAdminUser,
} from "../controllers/adminUsersController.ts";
import {
  claimAdmin,
  getAuthStatus,
  getSession,
  loginAdmin,
  logoutAdmin,
  requireAdminAuth,
  requireSuperAdmin,
} from "../controllers/authController.ts";
import {
  createAdminProgram,
  createAdminProgramCourse,
  deleteAdminProgram,
  deleteAdminProgramCourse,
  evaluatePublicAssessment,
  getAdminSaseSettings,
  getPublicPrograms,
  listAdminAssessments,
  listAdminAuditLogs,
  listAdminProgramCourses,
  listAdminPrograms,
  updateAdminProgram,
  updateAdminProgramCourse,
  updateAdminProgramScoreRule,
  updateAdminSaseSettings,
} from "../controllers/programController.ts";

export function createApiRouter(): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Public student explorer catalog & assessment evaluation
  router.get("/catalog", getPublicPrograms);
  router.post("/assessments", evaluatePublicAssessment);

  // Admin authentication routes
  router.get("/admin/auth/status", getAuthStatus);
  router.post("/admin/auth/claim", claimAdmin);
  router.post("/admin/auth/login", loginAdmin);
  router.get("/admin/auth/session", requireAdminAuth, getSession);
  router.post("/admin/auth/logout", requireAdminAuth, logoutAdmin);

  // Protected admin resource routes
  router.get("/admin/programs", requireAdminAuth, listAdminPrograms);
  router.post("/admin/programs", requireAdminAuth, createAdminProgram);
  router.put("/admin/programs/:id", requireAdminAuth, updateAdminProgram);
  router.delete("/admin/programs/:id", requireAdminAuth, deleteAdminProgram);

  router.get("/admin/programs/:id/courses", requireAdminAuth, listAdminProgramCourses);
  router.post("/admin/programs/:id/courses", requireAdminAuth, createAdminProgramCourse);
  router.put("/admin/programs/:id/courses/:courseId", requireAdminAuth, updateAdminProgramCourse);
  router.delete("/admin/programs/:id/courses/:courseId", requireAdminAuth, deleteAdminProgramCourse);
  router.put("/admin/programs/:id/score-rules", requireAdminAuth, updateAdminProgramScoreRule);

  router.get("/admin/audit-logs", requireAdminAuth, listAdminAuditLogs);
  router.get("/admin/assessments", requireAdminAuth, listAdminAssessments);

  router.get("/admin/sase", requireAdminAuth, getAdminSaseSettings);
  router.put("/admin/sase", requireAdminAuth, updateAdminSaseSettings);

  // Administrator account management routes
  router.get("/admin/users", requireAdminAuth, listAdminUsers);
  router.post("/admin/users", requireAdminAuth, requireSuperAdmin, createAdminUser);
  router.put("/admin/users/:id", requireAdminAuth, requireSuperAdmin, updateAdminUser);
  router.delete("/admin/users/:id", requireAdminAuth, requireSuperAdmin, deleteAdminUser);

  return router;
}
