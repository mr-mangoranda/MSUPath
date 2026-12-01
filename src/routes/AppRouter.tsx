import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AdminDashboardView } from "../views/admin/AdminDashboardView";
import { AdminLoginView } from "../views/admin/AdminLoginView";
import { AdminProgramsView } from "../views/admin/AdminProgramsView";
import { AdminSaseView } from "../views/admin/AdminSaseView";
import { StudentExplorerView } from "../views/public/StudentExplorerView";
import { RedirectIfAuthenticated, RequireAdminAuth } from "./RouteGuards";

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Default entry opens the Admin Login / Admin Portal first */}
        <Route path="/" element={<Navigate to="/admin/login" replace />} />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

        <Route
          path="/admin/login"
          element={
            <RedirectIfAuthenticated>
              <AdminLoginView />
            </RedirectIfAuthenticated>
          }
        />

        <Route
          path="/admin/dashboard"
          element={
            <RequireAdminAuth>
              <AdminDashboardView />
            </RequireAdminAuth>
          }
        />
        <Route
          path="/admin/programs"
          element={
            <RequireAdminAuth>
              <AdminProgramsView />
            </RequireAdminAuth>
          }
        />
        <Route
          path="/admin/sase"
          element={
            <RequireAdminAuth>
              <AdminSaseView />
            </RequireAdminAuth>
          }
        />

        {/* Public student explorer */}
        <Route path="/explore" element={<StudentExplorerView />} />

        {/* Fallback route */}
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
