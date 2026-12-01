import type { AdminUser, AuthSessionResponse, AuthStatus } from "../models/types";
import { apiRequest } from "./apiClient";

export const authService = {
  getStatus(): Promise<AuthStatus> {
    return apiRequest<AuthStatus>("/api/admin/auth/status");
  },

  claim(payload: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }): Promise<AuthSessionResponse> {
    return apiRequest<AuthSessionResponse>("/api/admin/auth/claim", {
      method: "POST",
      body: payload,
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthSessionResponse> {
    return apiRequest<AuthSessionResponse>("/api/admin/auth/login", {
      method: "POST",
      body: payload,
    });
  },

  verifySession(token: string): Promise<{ admin: AdminUser }> {
    return apiRequest<{ admin: AdminUser }>("/api/admin/auth/session", { token });
  },

  logout(token: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>("/api/admin/auth/logout", {
      method: "POST",
      token,
    });
  },
};
