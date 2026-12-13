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
    <div className="min-h-dvh bg-[#fbf9f5] text-[#17201c] lg:grid lg:grid-cols-[264px_1fr]">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#022116]/65 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Editorial Dark Emerald-Maroon Sidebar */}
      <aside
        className={`editorial-ambient-dark fixed inset-y-0 left-0 z-40 flex w-66 flex-col border-r border-[#d5a62e]/25 text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[72px] items-center justify-between border-b border-white/12 px-5">
          <BrandMark light subtitle="ADMIN PORTAL" onClick={() => navigate("/admin/dashboard")} />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-white/80 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5 p-4" aria-label="Admin navigation">
          {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3.5 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
                  isActive
                    ? "border border-[#d5a62e]/40 bg-white/12 font-semibold text-[#e6c66d] shadow-sm"
                    : "border border-transparent text-white/80 hover:bg-white/8 hover:text-white"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </NavLink>
          ))}

          <div className="my-3 border-t border-white/12" />

          <Link
            to="/"
            className="flex items-center justify-between gap-2 rounded-md border border-transparent px-3.5 py-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/8 hover:text-white whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-3">
              <Compass className="h-4 w-4 shrink-0 text-[#e6c66d]" aria-hidden="true" />
              Student Explorer
            </span>
            <ExternalLink className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />
          </Link>
        </nav>

        <div className="border-t border-white/12 bg-black/15 p-4">
          <div className="mb-3 px-1">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-[#e6c66d] uppercase">
              {admin ? ADMIN_ROLE_LABELS[admin.role] : "Signed in"}
            </p>
            {admin?.fullName && (
              <p className="mt-1 truncate text-xs font-semibold text-white">{admin.fullName}</p>
            )}
            <p className="truncate text-[11px] text-white/70">{admin?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-10 w-full items-center justify-center gap-2 rounded-md border border-white/20 bg-white/8 px-3 py-2 text-xs font-semibold text-white transition-colors hover:border-[#e6c66d]/50 hover:bg-white/14 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-col bg-[radial-gradient(640px_circle_at_90%_4%,rgba(213,166,46,0.06),transparent_55%)]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-4 border-b border-[#dfd8cb] bg-[#fbf9f5]/90 px-4 backdrop-blur-md sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#dfd8cb] bg-white text-[#043927] hover:bg-[#f4efe6] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold tracking-[0.12em] text-[#6b0f24] uppercase">
                {breadcrumb}
              </p>
              <h1 className="font-editorial truncate text-lg font-bold tracking-tight text-[#043927] sm:text-xl">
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
