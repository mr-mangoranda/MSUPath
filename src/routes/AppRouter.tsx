import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AdminDashboardView } from "../views/admin/AdminDashboardView";
import { AdminLoginView } from "../views/admin/AdminLoginView";
import { AdminProgramsView } from "../views/admin/AdminProgramsView";
import { AdminSaseView } from "../views/admin/AdminSaseView";
import { AdminUsersView } from "../views/admin/AdminUsersView";
import { StudentExplorerView } from "../views/public/StudentExplorerView";
import { RedirectIfAuthenticated, RequireAdminAuth } from "./RouteGuards";

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public student explorer as root home page */}
        <Route path="/" element={<StudentExplorerView />} />
        <Route path="/explore" element={<Navigate to="/" replace />} />

        {/* Hidden admin portal routes (direct URL access only) */}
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
        <Route
          path="/admin/users"
          element={
            <RequireAdminAuth>
              <AdminUsersView />
            </RequireAdminAuth>
          }
        />

        {/* Fallback route returns to public home without exposing admin routes */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
