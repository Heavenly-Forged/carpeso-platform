import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Briefcase,
  CalendarCheck,
  ClipboardCheck,
  DollarSign,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { BrandLogo } from "../components/BrandLogo";
import { ConfirmDialog } from "../components/ConfirmDialog";

export function ManagementLayout() {
  const { user, logout, hasPermission } = useAuth();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  function handleConfirmLogout() {
    setConfirmLogoutOpen(false);
    logout();
  }

  const navClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-md text-xs font-medium transition ${
      isActive
        ? "bg-white/10 text-white font-semibold"
        : "text-zinc-400 hover:text-white hover:bg-white/5"
    }`;

  return (
    <div className="min-h-screen flex bg-[#F4F4F6] text-[#111113]">
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 lg:hidden animate-fade-in"
        />
      )}

      {/* Slide-in drawer below 1024px, fixed sidebar above it */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 max-w-[84vw] overflow-y-auto bg-[#111114] text-white flex flex-col border-r border-white/10 shrink-0 transition-[translate,visibility] duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:visible ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full invisible"
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <Link to="/manage">
            <BrandLogo variant="dark" size="sm" showSubtext />
          </Link>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-2 -mr-2 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3.5 space-y-1">
          <NavLink to="/manage" end className={navClass}>
            <LayoutDashboard className="w-4 h-4 text-[#D71920]" />
            Dashboard
          </NavLink>

          <NavLink to="/manage/hr" className={navClass}>
            <Briefcase className="w-4 h-4 text-[#D71920]" />
            {hasPermission("hr:manage") ? "HR & My Attendance" : "My HR & Attendance"}
          </NavLink>

          {(hasPermission("reservations:manage") || hasPermission("appointments:manage")) && (
            <NavLink to="/manage/sales" className={navClass}>
              <CalendarCheck className="w-4 h-4 text-[#D71920]" />
              Sales & Bookings
            </NavLink>
          )}

          {(hasPermission("orders:manage") ||
            hasPermission("progress:update_sales") ||
            hasPermission("progress:update_prep")) && (
            <NavLink to="/manage/orders" className={navClass}>
              <ClipboardCheck className="w-4 h-4 text-[#D71920]" />
              Orders & Progress
            </NavLink>
          )}

          {(hasPermission("payments:verify") || hasPermission("accounting:manage")) && (
            <NavLink to="/manage/accounting" className={navClass}>
              <DollarSign className="w-4 h-4 text-[#D71920]" />
              Accounting & Ledger
            </NavLink>
          )}

          {hasPermission("catalog:read") && (
            <NavLink to="/manage/inventory" className={navClass}>
              <Package className="w-4 h-4 text-[#D71920]" />
              Catalog & Inventory
            </NavLink>
          )}

          {(hasPermission("users:manage") || hasPermission("roles:manage")) && (
            <NavLink to="/manage/users" className={navClass}>
              <Users className="w-4 h-4 text-[#D71920]" />
              Users & Roles
            </NavLink>
          )}

          {hasPermission("audit:view") && (
            <NavLink to="/manage/audit" className={navClass}>
              <Shield className="w-4 h-4 text-[#D71920]" />
              Audit Logs
            </NavLink>
          )}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div>
            <div className="text-xs font-semibold truncate">{user?.full_name}</div>
            <div className="text-[11px] text-zinc-400 truncate">{user?.roles.join(", ")}</div>
          </div>

          <Link
            to="/"
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-md text-[11px] font-medium text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Public Showroom
          </Link>

          <button
            type="button"
            onClick={() => setConfirmLogoutOpen(true)}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-md text-xs font-medium bg-[#1C1C21] hover:bg-[#D71920] transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Log out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-zinc-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              className="lg:hidden p-2 -ml-2 rounded-lg text-zinc-700 hover:bg-zinc-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-sm font-bold tracking-tight text-zinc-900 whitespace-nowrap">
              Management Portal
            </h1>
          </div>
          <span className="hidden sm:block truncate text-xs px-3 py-1 rounded-md bg-zinc-100 text-zinc-700 font-mono border border-zinc-200">
            {user?.email}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div key={location.pathname} className="animate-page-enter min-w-0">
            <Outlet />
          </div>
        </main>
      </div>

      <ConfirmDialog
        open={confirmLogoutOpen}
        variant="light"
        title="Log out of Operations Portal?"
        message="Your session will end and you will be redirected to the public CARPESO showroom."
        confirmLabel="Log out"
        cancelLabel="Cancel"
        onConfirm={handleConfirmLogout}
        onCancel={() => setConfirmLogoutOpen(false)}
      />
    </div>
  );
}
