import type {
  AssessmentEvaluationResponse,
  Category,
  CourseFormValues,
  CourseRecord,
  ProgramAuditLogRecord,
  ProgramFormValues,
  ProgramRecord,
  ProgramScoreRule,
  SaseConfig,
  ScoreRuleFormValues,
  StudentAssessmentRecord,
} from "../models/types";
import { apiRequest } from "./apiClient";

export const catalogService = {
  getPublicCatalog(): Promise<{ programs: ProgramRecord[]; saseConfig: SaseConfig }> {
    return apiRequest<{ programs: ProgramRecord[]; saseConfig: SaseConfig }>("/api/catalog");
  },

  evaluateAssessment(payload: {
    studentName: string;
    preferredCategory: Category | null;
    mathScore: number;
    scienceScore: number;
    englishScore: number;
    aptitudeScore: number;
  }): Promise<AssessmentEvaluationResponse> {
    return apiRequest<AssessmentEvaluationResponse>("/api/assessments", {
      method: "POST",
      body: payload,
    });
  },

  listAdminPrograms(token: string): Promise<{ programs: ProgramRecord[] }> {
    return apiRequest<{ programs: ProgramRecord[] }>("/api/admin/programs", { token });
  },

  createProgram(token: string, values: ProgramFormValues): Promise<{ program: ProgramRecord }> {
    return apiRequest<{ program: ProgramRecord }>("/api/admin/programs", {
      method: "POST",
      body: values,
      token,
    });
  },

  updateProgram(
    token: string,
    id: string,
    values: ProgramFormValues,
  ): Promise<{ program: ProgramRecord }> {
    return apiRequest<{ program: ProgramRecord }>(`/api/admin/programs/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: values,
      token,
    });
  },

  deleteProgram(token: string, id: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(`/api/admin/programs/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    });
  },

  createCourse(
    token: string,
    programId: string,
    values: CourseFormValues,
  ): Promise<{ course: CourseRecord }> {
    return apiRequest<{ course: CourseRecord }>(
      `/api/admin/programs/${encodeURIComponent(programId)}/courses`,
      {
        method: "POST",
        body: values,
        token,
      },
    );
  },

  updateCourse(
    token: string,
    programId: string,
    courseId: string,
    values: CourseFormValues,
  ): Promise<{ course: CourseRecord }> {
    return apiRequest<{ course: CourseRecord }>(
      `/api/admin/programs/${encodeURIComponent(programId)}/courses/${encodeURIComponent(courseId)}`,
      {
        method: "PUT",
        body: values,
        token,
      },
    );
  },

  deleteCourse(token: string, programId: string, courseId: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(
      `/api/admin/programs/${encodeURIComponent(programId)}/courses/${encodeURIComponent(courseId)}`,
      {
        method: "DELETE",
        token,
      },
    );
  },

  upsertScoreRule(
    token: string,
    programId: string,
    values: ScoreRuleFormValues,
  ): Promise<{ scoreRule: ProgramScoreRule }> {
    return apiRequest<{ scoreRule: ProgramScoreRule }>(
      `/api/admin/programs/${encodeURIComponent(programId)}/score-rules`,
      {
        method: "PUT",
        body: values,
        token,
      },
    );
  },

  listAuditLogs(token: string): Promise<{ auditLogs: ProgramAuditLogRecord[] }> {
    return apiRequest<{ auditLogs: ProgramAuditLogRecord[] }>("/api/admin/audit-logs", { token });
  },

  listAssessments(token: string): Promise<{ assessments: StudentAssessmentRecord[] }> {
    return apiRequest<{ assessments: StudentAssessmentRecord[] }>("/api/admin/assessments", { token });
  },

  getSaseSettings(token: string): Promise<{ saseConfig: SaseConfig }> {
    return apiRequest<{ saseConfig: SaseConfig }>("/api/admin/sase", { token });
  },

  updateSaseSettings(
    token: string,
    values: Omit<SaseConfig, "updatedAt">,
  ): Promise<{ saseConfig: SaseConfig }> {
    return apiRequest<{ saseConfig: SaseConfig }>("/api/admin/sase", {
      method: "PUT",
      body: values,
      token,
    });
  },
};
