import { useCallback, useEffect, useState } from "react";
import { validateSaseForm } from "../models/catalogModel";
import type { SaseConfig } from "../models/types";
import { ApiError } from "../services/apiClient";
import { catalogService } from "../services/catalogService";
import { useAuthController } from "./useAuthController";

export function useSaseController() {
  const { token, invalidateSession } = useAuthController();
  const [config, setConfig] = useState<SaseConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  const loadConfig = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError("");
    try {
      const data = await catalogService.getSaseSettings(token);
      setConfig(data.saseConfig);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) invalidateSession();
      setError(err instanceof Error ? err.message : "Unable to load SASE settings.");
    } finally {
      setIsLoading(false);
    }
  }, [token, invalidateSession]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const saveConfig = useCallback(
    async (values: Omit<SaseConfig, "updatedAt">): Promise<boolean> => {
      if (!token) return false;
      const validation = validateSaseForm(values);
      if (validation) {
        setError(validation);
        setSavedMessage("");
        return false;
      }

      setIsSaving(true);
      setError("");
      setSavedMessage("");
      try {
        const data = await catalogService.updateSaseSettings(token, values);
        setConfig(data.saseConfig);
        setSavedMessage("SASE guidance settings updated.");
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) invalidateSession();
        setError(err instanceof Error ? err.message : "Failed to save SASE settings.");
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [token, invalidateSession],
  );

  return {
    config,
    isLoading,
    isSaving,
    error,
    savedMessage,
    reload: loadConfig,
    saveConfig,
  };
}
