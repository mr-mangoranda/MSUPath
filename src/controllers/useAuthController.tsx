import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { validateClaimForm, validateLoginForm } from "../models/catalogModel";
import type { AdminUser, AuthStatus } from "../models/types";
import { ApiError } from "../services/apiClient";
import { authService } from "../services/authService";

interface AuthControllerValue {
  token: string | null;
  admin: AdminUser | null;
  authStatus: AuthStatus | null;
  isCheckingStatus: boolean;
  isSubmitting: boolean;
  error: string;
  clearError: () => void;
  refreshAuthStatus: () => Promise<void>;
  claimAccount: (
    fullName: string,
    email: string,
    password: string,
    confirmPassword: string,
  ) => Promise<boolean>;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  invalidateSession: () => void;
}

const AuthContext = createContext<AuthControllerValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Bearer token held strictly in React memory (never persisted in Web Storage)
  const [token, setToken] = useState<string | null>(null);
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const clearError = useCallback(() => setError(""), []);

  const refreshAuthStatus = useCallback(async () => {
    setIsCheckingStatus(true);
    try {
      const status = await authService.getStatus();
      setAuthStatus(status);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach authentication service.");
    } finally {
      setIsCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const claimAccount = useCallback(
    async (
      fullName: string,
      email: string,
      password: string,
      confirmPassword: string,
    ): Promise<boolean> => {
      const validationError = validateClaimForm(fullName, email, password, confirmPassword);
      if (validationError) {
        setError(validationError);
        return false;
      }

      setError("");
      setIsSubmitting(true);
      try {
        const session = await authService.claim({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          confirmPassword,
        });
        setToken(session.token);
        setAdmin(session.admin);
        setAuthStatus({ mode: "login", configuredEmail: session.admin.email });
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unable to initialize admin account.";
        setError(message);
        if (err instanceof ApiError && err.status === 409) {
          void refreshAuthStatus();
        }
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [refreshAuthStatus],
  );

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    const validationError = validateLoginForm(email, password);
    if (validationError) {
      setError(validationError);
      return false;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const session = await authService.login({ email: email.trim(), password });
      setToken(session.token);
      setAdmin(session.admin);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const invalidateSession = useCallback(() => {
    setToken(null);
    setAdmin(null);
  }, []);

  const logout = useCallback(async () => {
    const currentToken = token;
    invalidateSession();
    if (currentToken) {
      try {
        await authService.logout(currentToken);
      } catch {
        // Ignore network errors during logout cleanup
      }
    }
  }, [token, invalidateSession]);

  return (
    <AuthContext.Provider
      value={{
        token,
        admin,
        authStatus,
        isCheckingStatus,
        isSubmitting,
        error,
        clearError,
        refreshAuthStatus,
        claimAccount,
        login,
        logout,
        invalidateSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthController(): AuthControllerValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuthController must be used within an AuthProvider.");
  }
  return ctx;
}
