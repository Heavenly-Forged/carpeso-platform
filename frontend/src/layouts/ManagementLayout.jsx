import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Briefcase,
  CalendarCheck,
  ClipboardCheck,
  DollarSign,
  LayoutDashboard,
  LogOut,
  Package,
  Shield,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function ManagementLayout() {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  const navClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2.5 transition ${
      isActive
        ? "bg-[#1C1C1C] text-white border-l-2 border-[#D71920]"
        : "text-[#858585] hover:text-white hover:bg-[#1C1C1C]/60"
    }`;

  return (
    <div className="min-h-screen flex bg-[#F2F2F2] text-[#111111]">
      <aside className="w-64 bg-[#111111] text-white flex flex-col border-r border-white/10 shrink-0">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-white/10">
          <span className="w-7 h-7 bg-[#D71920] flex items-center justify-center font-black text-sm">
            C
          </span>
          <div>
            <div className="font-extrabold tracking-[0.18em] text-sm">
              CAR<span className="text-[#D71920]">PESO</span>
            </div>
            <div className="text-[10px] uppercase tracking-widest text-[#858585]">Operations</div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 text-xs uppercase tracking-wider">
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

          {(hasPermission("payments:verify") ||
            hasPermission("invoices:manage") ||
            hasPermission("ledger:view")) && (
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

        <div className="p-4 border-t border-white/10">
          <div className="text-xs font-semibold truncate">{user?.full_name}</div>
          <div className="text-[11px] text-[#858585] truncate mb-3">{user?.roles.join(", ")}</div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 text-xs uppercase tracking-wider bg-[#1C1C1C] hover:bg-[#D71920] transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-black/10 px-8 flex items-center justify-between">
          <h1 className="text-sm font-bold uppercase tracking-widest text-[#111111]">
            Management Portal
          </h1>
          <span className="text-xs px-2.5 py-1 bg-[#111111] text-white font-mono">
            {user?.email}
          </span>
        </header>

        <main className="flex-1 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
