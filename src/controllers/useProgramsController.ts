import { useCallback, useEffect, useMemo, useState } from "react";
import { CATEGORIES, filterPrograms, validateProgramForm } from "../models/catalogModel";
import type { Category, ProgramFormValues, ProgramRecord, ProgramStatus } from "../models/types";
import { ApiError } from "../services/apiClient";
import { catalogService } from "../services/catalogService";
import { useAuthController } from "./useAuthController";

export interface CatalogMetrics {
  total: number;
  verified: number;
  pending: number;
  archived: number;
  byCategory: { name: Category; count: number }[];
}

export function useProgramsController() {
  const { token, invalidateSession } = useAuthController();
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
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
      const data = await catalogService.listAdminPrograms(token);
      setPrograms(data.programs);
    } catch (err) {
      setError(handleApiError(err, "Unable to load program catalog."));
    } finally {
      setIsLoading(false);
    }
  }, [token, handleApiError]);

  useEffect(() => {
    void loadPrograms();
  }, [loadPrograms]);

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
    const byCategory = CATEGORIES.map((cat) => ({
      name: cat.name,
      count: programs.filter((p) => p.category === cat.name).length,
    }));
    return { total: programs.length, verified, pending, archived, byCategory };
  }, [programs]);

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
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to update program.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError],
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

  const clearFilters = useCallback(() => {
    setQuery("");
    setCategoryFilter("All");
    setStatusFilter("All");
  }, []);

  return {
    programs,
    filteredPrograms,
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
  };
}
