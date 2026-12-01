import { useCallback, useEffect, useMemo, useState } from "react";
import { filterAdminAccounts, validateAdminAccountForm } from "../models/catalogModel";
import type { AdminAccount, AdminAccountFormValues } from "../models/types";
import { adminUsersService } from "../services/adminUsersService";
import { ApiError } from "../services/apiClient";
import { useAuthController } from "./useAuthController";

export function useAdminUsersController() {
  const { token, admin, invalidateSession } = useAuthController();
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const isSuperAdmin = admin?.role === "super_admin";

  const handleApiError = useCallback(
    (err: unknown, fallback: string): string => {
      if (err instanceof ApiError && err.status === 401) {
        invalidateSession();
      }
      return err instanceof Error ? err.message : fallback;
    },
    [invalidateSession],
  );

  const loadAccounts = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError("");
    try {
      const data = await adminUsersService.list(token);
      setAccounts(data.admins);
    } catch (err) {
      setError(handleApiError(err, "Unable to load administrator accounts."));
    } finally {
      setIsLoading(false);
    }
  }, [token, handleApiError]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const filteredAccounts = useMemo(
    () => filterAdminAccounts(accounts, query),
    [accounts, query],
  );

  const createAccount = useCallback(
    async (values: AdminAccountFormValues): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: "Session expired." };
      const validation = validateAdminAccountForm(values, false);
      if (validation) return { ok: false, error: validation };

      setIsSaving(true);
      try {
        const { admin: created } = await adminUsersService.create(token, {
          fullName: values.fullName.trim(),
          email: values.email.trim().toLowerCase(),
          role: values.role,
          password: values.password,
        });
        setAccounts((prev) => [...prev, created]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to create administrator account.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError],
  );

  const updateAccount = useCallback(
    async (
      id: string,
      values: AdminAccountFormValues,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: "Session expired." };
      const validation = validateAdminAccountForm(values, true);
      if (validation) return { ok: false, error: validation };

      setIsSaving(true);
      try {
        const { admin: updated } = await adminUsersService.update(token, id, {
          fullName: values.fullName.trim(),
          email: values.email.trim().toLowerCase(),
          role: values.role,
          password: values.password,
        });
        setAccounts((prev) => prev.map((item) => (item.id === id ? updated : item)));
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to update administrator account.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError],
  );

  const deleteAccount = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: "Session expired." };
      setIsSaving(true);
      try {
        await adminUsersService.remove(token, id);
        setAccounts((prev) => prev.filter((item) => item.id !== id));
        return { ok: true };
      } catch (err) {
        return { ok: false, error: handleApiError(err, "Failed to delete administrator account.") };
      } finally {
        setIsSaving(false);
      }
    },
    [token, handleApiError],
  );

  return {
    accounts,
    filteredAccounts,
    currentAdminEmail: admin?.email ?? "",
    isSuperAdmin,
    query,
    setQuery,
    isLoading,
    isSaving,
    error,
    reload: loadAccounts,
    createAccount,
    updateAccount,
    deleteAccount,
  };
}
