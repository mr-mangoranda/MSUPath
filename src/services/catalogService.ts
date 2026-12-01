import type { ProgramFormValues, ProgramRecord, SaseConfig } from "../models/types";
import { apiRequest } from "./apiClient";

export const catalogService = {
  getPublicCatalog(): Promise<{ programs: ProgramRecord[]; saseConfig: SaseConfig }> {
    return apiRequest<{ programs: ProgramRecord[]; saseConfig: SaseConfig }>("/api/catalog");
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
