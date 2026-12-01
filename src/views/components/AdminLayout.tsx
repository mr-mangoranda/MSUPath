import {
  BookOpen,
  Compass,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuthController } from "../../controllers/useAuthController";
import { ADMIN_ROLE_LABELS } from "../../models/catalogModel";
import { BrandMark } from "./BrandMark";

interface AdminLayoutProps {
  breadcrumb: string;
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}

const ADMIN_NAV_ITEMS = [
  { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/programs", label: "Programs", icon: BookOpen },
  { to: "/admin/sase", label: "SASE Guidance", icon: SlidersHorizontal },
  { to: "/admin/users", label: "Administrators", icon: Users },
] as const;

export function AdminLayout({ breadcrumb, title, actions, children }: AdminLayoutProps) {
  const { admin, logout } = useAuthController();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/admin/login", { replace: true });
  };

  return (
    <div className="min-h-dvh bg-[#f8faf7] text-[#17251f] lg:grid lg:grid-cols-[256px_1fr]">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#031f17]/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[#d8e4da] bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#d8e4da] px-5">
          <BrandMark subtitle="ADMIN PORTAL" onClick={() => navigate("/admin/dashboard")} />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#064e3b] hover:bg-[#f2f6f2] lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-4" aria-label="Admin navigation">
          {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-[#e8f1ea] text-[#064e3b] font-semibold"
                    : "text-[#34423b] hover:bg-[#f2f6f2] hover:text-[#064e3b]"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </NavLink>
          ))}

          <div className="my-3 border-t border-[#d8e4da]" />

          <Link
            to="/"
            className="flex items-center justify-between gap-2 rounded-md px-3.5 py-2.5 text-sm font-medium text-[#34423b] transition-colors hover:bg-[#f2f6f2] hover:text-[#064e3b] whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-3">
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              Student Explorer
            </span>
            <ExternalLink className="h-3.5 w-3.5 text-[#62716a]" aria-hidden="true" />
          </Link>
        </nav>

        <div className="border-t border-[#d8e4da] p-4">
          <div className="mb-3 px-1">
            <p className="text-[11px] font-semibold tracking-wider text-[#62716a] uppercase">
              {admin ? ADMIN_ROLE_LABELS[admin.role] : "Signed in"}
            </p>
            {admin?.fullName && (
              <p className="mt-0.5 truncate text-xs font-semibold text-[#064e3b]">
                {admin.fullName}
              </p>
            )}
            <p className="truncate text-[11px] text-[#62716a]">{admin?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-10 w-full items-center justify-center gap-2 rounded-md border border-[#d8e4da] bg-white px-3 py-2 text-xs font-semibold text-[#17251f] transition-colors hover:bg-[#f2f6f2] whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#d8e4da] bg-white/95 px-4 backdrop-blur-xs sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#d8e4da] text-[#064e3b] hover:bg-[#f2f6f2] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs text-[#62716a]">{breadcrumb}</p>
              <h1 className="truncate text-base font-bold tracking-tight text-[#064e3b] sm:text-lg">
                {title}
              </h1>
            </div>
          </div>

          {actions && <div className="flex shrink-0 items-center gap-3">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
