import { Router } from "express";
import {
  claimAdmin,
  getAuthStatus,
  getSession,
  loginAdmin,
  logoutAdmin,
  requireAdminAuth,
} from "../controllers/authController.ts";
import {
  createAdminProgram,
  deleteAdminProgram,
  getAdminSaseSettings,
  getPublicPrograms,
  listAdminPrograms,
  updateAdminProgram,
  updateAdminSaseSettings,
} from "../controllers/programController.ts";

export function createApiRouter(): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Public student explorer catalog
  router.get("/catalog", getPublicPrograms);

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

  router.get("/admin/sase", requireAdminAuth, getAdminSaseSettings);
  router.put("/admin/sase", requireAdminAuth, updateAdminSaseSettings);

  return router;
}
