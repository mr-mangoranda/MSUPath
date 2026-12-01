import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthController } from "../controllers/useAuthController";

export function RequireAdminAuth({ children }: { children: ReactNode }) {
  const { token } = useAuthController();
  const location = useLocation();

  if (!token) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { token } = useAuthController();

  if (token) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <>{children}</>;
}
