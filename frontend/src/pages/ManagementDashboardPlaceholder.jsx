import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CalendarCheck,
  ClipboardCheck,
  DollarSign,
  Package,
  Shield,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

export function ManagementDashboardPlaceholder() {
  const { user, hasPermission } = useAuth();
  const [metrics, setMetrics] = useState({
    vehiclesCount: 0,
    lowStockParts: [],
    pendingReservations: 0,
    pendingAppointments: 0,
    openOrders: 0,
    accountingSummary: null,
    pendingLeaves: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      try {
        const [vehicles, parts, reservations, appointments, orders, acctSum, leaves] =
          await Promise.all([
            hasPermission("catalog:read")
              ? apiRequest("/inventory/vehicles").catch(() => [])
              : Promise.resolve([]),
            hasPermission("catalog:read")
              ? apiRequest("/inventory/parts").catch(() => [])
              : Promise.resolve([]),
            hasPermission("reservations:manage")
              ? apiRequest("/sales/manage/reservations").catch(() => [])
              : Promise.resolve([]),
            hasPermission("appointments:manage")
              ? apiRequest("/sales/manage/appointments").catch(() => [])
              : Promise.resolve([]),
            hasPermission("orders:manage")
              ? apiRequest("/orders/manage/part-orders").catch(() => [])
              : Promise.resolve([]),
            hasPermission("accounting:manage")
              ? apiRequest("/accounting/manage/summary").catch(() => null)
              : Promise.resolve(null),
            hasPermission("hr:manage")
              ? apiRequest("/hr/manage/leaves").catch(() => [])
              : Promise.resolve([]),
          ]);

        setMetrics({
          vehiclesCount: vehicles.filter((v) => v.status !== "sold").length,
          lowStockParts: parts.filter((p) => p.is_active && p.is_low_stock),
          pendingReservations: reservations.filter((r) => r.status === "pending").length,
          pendingAppointments: appointments.filter((a) => a.status === "pending").length,
          openOrders: orders.filter((o) => !["completed", "cancelled"].includes(o.status)).length,
          accountingSummary: acctSum,
          pendingLeaves: leaves.filter((l) => l.status === "pending").length,
        });
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, [hasPermission]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-[#D71920]">
            Operations Command Center
          </div>
          <h2 className="text-2xl font-black uppercase tracking-tight mt-1">
            Welcome back, {user?.full_name}
          </h2>
          <p className="text-xs text-[#858585] mt-0.5">
            Active Roles: <strong>{user?.roles.join(", ")}</strong>
          </p>
        </div>

        <Link
          to="/manage/hr"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#111111] hover:bg-[#D71920] text-white text-xs font-bold uppercase tracking-wider transition"
        >
          <Briefcase className="w-4 h-4" /> Daily Clock-In & HR Portal
        </Link>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs uppercase tracking-widest text-[#858585]">
          Aggregating live operational metrics...
        </div>
      ) : (
        <>
          {/* Live KPI Cards */}
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {hasPermission("reservations:manage") && (
              <Link
                to="/manage/sales"
                className="bg-white border border-black/10 hover:border-[#D71920] p-5 transition"
              >
                <div className="flex items-center justify-between text-[#858585] text-[11px] uppercase font-bold">
                  <span>Pending Sales Leads</span>
                  <CalendarCheck className="w-4 h-4 text-[#D71920]" />
                </div>
                <div className="text-2xl font-black mt-2">
                  {metrics.pendingReservations} Reservations
                </div>
                <div className="text-xs text-[#858585] mt-1">
                  {metrics.pendingAppointments} test-drive / viewing requests
                </div>
              </Link>
            )}

            {hasPermission("orders:manage") && (
              <Link
                to="/manage/orders"
                className="bg-white border border-black/10 hover:border-[#D71920] p-5 transition"
              >
                <div className="flex items-center justify-between text-[#858585] text-[11px] uppercase font-bold">
                  <span>Active Parts Orders</span>
                  <ClipboardCheck className="w-4 h-4 text-[#D71920]" />
                </div>
                <div className="text-2xl font-black mt-2">{metrics.openOrders} Open Orders</div>
                <div className="text-xs text-[#858585] mt-1">Awaiting packing or release</div>
              </Link>
            )}

            {metrics.accountingSummary && (
              <Link
                to="/manage/accounting"
                className="bg-white border border-black/10 hover:border-[#D71920] p-5 transition"
              >
                <div className="flex items-center justify-between text-[#858585] text-[11px] uppercase font-bold">
                  <span>Net Financial Balance</span>
                  <DollarSign className="w-4 h-4 text-emerald-700" />
                </div>
                <div className="text-2xl font-black text-emerald-700 mt-2">
                  PHP {Number(metrics.accountingSummary.net_balance).toLocaleString()}
                </div>
                <div className="text-xs text-[#858585] mt-1">
                  {metrics.accountingSummary.pending_payments_count} payment proofs awaiting review
                </div>
              </Link>
            )}

            {hasPermission("catalog:read") && (
              <Link
                to="/manage/inventory"
                className="bg-white border border-black/10 hover:border-[#D71920] p-5 transition"
              >
                <div className="flex items-center justify-between text-[#858585] text-[11px] uppercase font-bold">
                  <span>Catalog & Stock Health</span>
                  <Package className="w-4 h-4 text-[#D71920]" />
                </div>
                <div className="text-2xl font-black mt-2">{metrics.vehiclesCount} Vehicles</div>
                <div className="text-xs text-[#858585] mt-1">
                  {metrics.lowStockParts.length} low-stock parts alerts
                </div>
              </Link>
            )}

            {hasPermission("hr:manage") && (
              <Link
                to="/manage/hr"
                className="bg-white border border-black/10 hover:border-[#D71920] p-5 transition"
              >
                <div className="flex items-center justify-between text-[#858585] text-[11px] uppercase font-bold">
                  <span>HR Leave Queue</span>
                  <Briefcase className="w-4 h-4 text-[#D71920]" />
                </div>
                <div className="text-2xl font-black mt-2">{metrics.pendingLeaves} Pending</div>
                <div className="text-xs text-[#858585] mt-1">Employee leave requests to review</div>
              </Link>
            )}
          </div>

          {/* Low-Stock Alert Table */}
          {hasPermission("catalog:read") && metrics.lowStockParts.length > 0 && (
            <div className="bg-white border border-amber-500/40 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black uppercase text-amber-800">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Low-Stock Parts Requiring Restock ({metrics.lowStockParts.length})
                </div>
                <Link
                  to="/manage/inventory"
                  className="text-xs font-bold uppercase text-[#D71920] flex items-center gap-1"
                >
                  Open Inventory <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {metrics.lowStockParts.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 bg-[#F2F2F2] border border-black/10 flex justify-between items-center"
                  >
                    <div>
                      <div className="font-mono text-[10px] text-[#858585]">{p.sku}</div>
                      <div className="font-bold">{p.name}</div>
                    </div>
                    <span className="px-2 py-1 bg-[#D71920] text-white font-bold text-[11px]">
                      {p.stock_quantity} left
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Module Directory */}
          <div className="bg-white border border-black/10 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase tracking-widest">
                Authorized Workspace Modules
              </h3>
              {hasPermission("audit:view") && (
                <Link
                  to="/manage/audit"
                  className="inline-flex items-center gap-1 text-xs font-bold uppercase text-[#858585] hover:text-[#111111]"
                >
                  <Shield className="w-3.5 h-3.5 text-[#D71920]" /> System Audit Trail
                </Link>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {user?.permissions.map((perm) => (
                <span
                  key={perm}
                  className="px-2.5 py-1 bg-[#F2F2F2] border border-black/10 text-[11px] font-mono"
                >
                  {perm}
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
