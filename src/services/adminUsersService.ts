import type { AdminAccount, AdminAccountFormValues } from "../models/types";
import { apiRequest } from "./apiClient";

export const adminUsersService = {
  list(token: string): Promise<{ admins: AdminAccount[] }> {
    return apiRequest<{ admins: AdminAccount[] }>("/api/admin/users", { token });
  },

  create(token: string, values: AdminAccountFormValues): Promise<{ admin: AdminAccount }> {
    return apiRequest<{ admin: AdminAccount }>("/api/admin/users", {
      method: "POST",
      token,
      body: values,
    });
  },

  update(
    token: string,
    id: string,
    values: AdminAccountFormValues,
  ): Promise<{ admin: AdminAccount }> {
    return apiRequest<{ admin: AdminAccount }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: "PUT",
      token,
      body: values,
    });
  },

  remove(token: string, id: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    });
  },
};
