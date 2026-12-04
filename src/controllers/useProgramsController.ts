import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CATEGORIES,
  filterPrograms,
  validateCourseForm,
  validateProgramForm,
  validateScoreRuleForm,
} from "../models/catalogModel";
import type {
  Category,
  CourseFormValues,
  ProgramAuditLogRecord,
  ProgramFormValues,
  ProgramRecord,
  ProgramStatus,
  ScoreRuleFormValues,
  StudentAssessmentRecord,
} from "../models/types";
import { ApiError } from "../services/apiClient";
import { catalogService } from "../services/catalogService";
import { useAuthController } from "./useAuthController";

export interface CatalogMetrics {
  total: number;
  verified: number;
  pending: number;
  archived: number;
  totalCourses: number;
  totalAssessments: number;
  byCategory: { name: Category; count: number }[];
}

export function useProgramsController() {
  const { token, invalidateSession } = useAuthController();
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<ProgramAuditLogRecord[]>([]);
  const [recentAssessments, setRecentAssessments] = useState<StudentAssessmentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"All" | Category>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | ProgramStatus>("All");

  const handleApiError = useCallback(
    (err: unknown, fallback: string): string => {
      if (err instanceof ApiError && err.status === 401) {
        invalidateSession();
      }
      return err instanceof Error ? err.message : fallback;
    },
    [invalidateSession],
  );

  const loadPrograms = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError("");
    try {
      const [programsRes, auditRes, assessmentsRes] = await Promise.allSettled([
        catalogService.listAdminPrograms(token),
        catalogService.listAuditLogs(token),
        catalogService.listAssessments(token),
      ]);

      if (programsRes.status === "fulfilled") {
        setPrograms(programsRes.value.programs);
      } else {
        throw programsRes.reason;
      }

      if (auditRes.status === "fulfilled") {
        setAuditLogs(auditRes.value.auditLogs);
      }
      if (assessmentsRes.status === "fulfilled") {
        setRecentAssessments(assessmentsRes.value.assessments);
      }
    } catch (err) {
      setError(handleApiError(err, "Unable to load program catalog."));
    } finally {
      setIsLoading(false);
    }
  }, [token, handleApiError]);

  useEffect(() => {
    void loadPrograms();
  }, [loadPrograms]);

  const refreshAuditLogs = useCallback(async () => {
    if (!token) return;
    try {
      const { auditLogs: nextLogs } = await catalogService.listAuditLogs(token);
      setAuditLogs(nextLogs);
    } catch {
      // Non-fatal refresh
    }
  }, [token]);

  const filteredPrograms = useMemo(
    () =>
      filterPrograms(programs, {
        query,
        category: categoryFilter,
        status: statusFilter,
      }),
    [programs, query, categoryFilter, statusFilter],
  );

  const metrics: CatalogMetrics = useMemo(() => {
    const verified = programs.filter((p) => p.status === "verified").length;
    const pending = programs.filter((p) => p.status === "pending_verification").length;
    const archived = programs.filter((p) => p.status === "archived").length;
    const totalCourses = programs.reduce((sum, p) => sum + (p.courses?.length ?? 0), 0);
    const byCategory = CATEGORIES.map((cat) => ({
      name: cat.name,
      count: programs.filter((p) => p.category === cat.name).length,
    }));
    return {
      total: programs.length,
      verified,
      pending,
      archived,
      totalCourses,
      totalAssessments: recentAssessments.length,
      byCategory,
    };
  }, [programs, recentAssessments]);

  const createProgram = useCallback(
    async (values: ProgramFormValues): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: "Session expired." };
      const validation = validateProgramForm(values);
      if (validation) return { ok: false, error: validation };

      setIsSaving(true);
      try {
        const { program } = await catalogService.createProgram(token, values);
        setPrograms((prev) => [program, ...prev]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to create program.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError],
  );

  const updateProgram = useCallback(
    async (id: string, values: ProgramFormValues): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: "Session expired." };
      const validation = validateProgramForm(values);
      if (validation) return { ok: false, error: validation };

      setIsSaving(true);
      try {
        const { program } = await catalogService.updateProgram(token, id, values);
        setPrograms((prev) => prev.map((item) => (item.id === id ? program : item)));
        void refreshAuditLogs();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to update program.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError, refreshAuditLogs],
  );

  const deleteProgram = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: "Session expired." };
      setIsSaving(true);
      try {
        await catalogService.deleteProgram(token, id);
        setPrograms((prev) => prev.filter((item) => item.id !== id));
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to delete program.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError],
  );

  const addCourse = useCallback(
    async (
      programId: string,
      values: CourseFormValues,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: "Session expired." };
      const validation = validateCourseForm(values);
      if (validation) return { ok: false, error: validation };

      setIsSaving(true);
      try {
        const { course } = await catalogService.createCourse(token, programId, values);
        setPrograms((prev) =>
          prev.map((p) =>
            p.id === programId
              ? {
                  ...p,
                  courses: [...(p.courses ?? []), course].sort(
                    (a, b) =>
                      a.yearLevel - b.yearLevel ||
                      a.semester.localeCompare(b.semester) ||
                      a.courseCode.localeCompare(b.courseCode),
                  ),
                }
              : p,
          ),
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to add course.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError],
  );

  const editCourse = useCallback(
    async (
      programId: string,
      courseId: string,
      values: CourseFormValues,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: "Session expired." };
      const validation = validateCourseForm(values);
      if (validation) return { ok: false, error: validation };

      setIsSaving(true);
      try {
        const { course } = await catalogService.updateCourse(token, programId, courseId, values);
        setPrograms((prev) =>
          prev.map((p) =>
            p.id === programId
              ? {
                  ...p,
                  courses: (p.courses ?? [])
                    .map((c) => (c.id === courseId ? course : c))
                    .sort(
                      (a, b) =>
                        a.yearLevel - b.yearLevel ||
                        a.semester.localeCompare(b.semester) ||
                        a.courseCode.localeCompare(b.courseCode),
                    ),
                }
              : p,
          ),
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to update course.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError],
  );

  const removeCourse = useCallback(
    async (programId: string, courseId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: "Session expired." };
      setIsSaving(true);
      try {
        await catalogService.deleteCourse(token, programId, courseId);
        setPrograms((prev) =>
          prev.map((p) =>
            p.id === programId
              ? { ...p, courses: (p.courses ?? []).filter((c) => c.id !== courseId) }
              : p,
          ),
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to remove course.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError],
  );

  const saveScoreRule = useCallback(
    async (
      programId: string,
      values: ScoreRuleFormValues,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: "Session expired." };
      const validation = validateScoreRuleForm(values);
      if (validation) return { ok: false, error: validation };

      setIsSaving(true);
      try {
        const { scoreRule } = await catalogService.upsertScoreRule(token, programId, values);
        setPrograms((prev) =>
          prev.map((p) => (p.id === programId ? { ...p, scoreRule } : p)),
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to save score rules.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError],
  );

  const clearFilters = useCallback(() => {
    setQuery("");
    setCategoryFilter("All");
    setStatusFilter("All");
  }, []);

  return {
    programs,
    filteredPrograms,
    auditLogs,
    recentAssessments,
    metrics,
    isLoading,
    isSaving,
    error,
    query,
    setQuery,
    categoryFilter,
    setCategoryFilter,
    statusFilter,
    setStatusFilter,
    clearFilters,
    reload: loadPrograms,
    createProgram,
    updateProgram,
    deleteProgram,
    addCourse,
    editCourse,
    removeCourse,
    saveScoreRule,
  };
}
