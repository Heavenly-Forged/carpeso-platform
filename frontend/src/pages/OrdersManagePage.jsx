import { useEffect, useState } from "react";
import { FileSpreadsheet, X } from "lucide-react";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { ProgressTracker } from "../components/ProgressTracker";
import { ReportModal } from "../components/ReportModal";

export function OrdersManagePage() {
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState("part_orders");
  const [partOrders, setPartOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: "", text: "" });
  const [reportOpen, setReportOpen] = useState(false);

  const [stageModal, setStageModal] = useState(null);
  const [stageStatus, setStageStatus] = useState("completed");
  const [stageNotes, setStageNotes] = useState("");

  async function loadAll() {
    setLoading(true);
    try {
      const [ordersData, resData] = await Promise.all([
        apiRequest("/orders/manage/part-orders").catch(() => []),
        apiRequest("/sales/manage/reservations").catch(() => []),
      ]);
      setPartOrders(ordersData);
      setReservations(resData);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function updatePartOrderStatus(id, status) {
    try {
      await apiRequest(`/orders/manage/part-orders/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setBanner({ type: "success", text: `Order updated to ${status.replace("_", " ")}.` });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  function openStageEditor(stage) {
    setStageModal(stage);
    setStageStatus(stage.status === "pending" ? "in_progress" : "completed");
    setStageNotes(stage.notes || "");
  }

  async function submitStageUpdate(e) {
    e.preventDefault();
    if (!stageModal) return;
    try {
      await apiRequest(`/orders/manage/progress-stages/${stageModal.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: stageStatus, notes: stageNotes.trim() || null }),
      });
      setStageModal(null);
      setBanner({ type: "success", text: "Milestone progress updated." });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Parts Orders & Purchase Progress Tracking
          </h2>
          <p className="text-xs text-zinc-500">
            Fulfill customer parts orders and update step-by-step vehicle & order milestones.
          </p>
        </div>

        {(hasPermission("orders:manage") ||
          hasPermission("progress:update_sales") ||
          hasPermission("progress:update_prep")) && (
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#D71920]" />
            Generate {tab === "part_orders" ? "Orders" : "Fulfillment Progress"} Report
          </button>
        )}
      </div>

      {banner.text && (
        <div
          className={`p-3.5 rounded-lg text-xs border flex justify-between items-center ${
            banner.type === "error"
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-900"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner({ type: "", text: "" })} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("part_orders")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
            tab === "part_orders"
              ? "bg-zinc-900 text-white border-zinc-900"
              : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300"
          }`}
        >
          Parts & Gear Orders ({partOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("vehicle_progress")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
            tab === "vehicle_progress"
              ? "bg-zinc-900 text-white border-zinc-900"
              : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300"
          }`}
        >
          Vehicle Purchase Progress ({reservations.length})
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-zinc-500">Loading order workflows...</div>
      ) : tab === "part_orders" ? (
        <div className="space-y-4">
          {partOrders.map((o) => (
            <div key={o.id} className="bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="font-mono text-xs font-bold text-[#D71920]">{o.reference_code}</div>
                  <div className="text-sm font-bold mt-0.5">
                    {o.customer_name}{" "}
                    <span className="text-xs font-normal text-zinc-500">({o.customer_email})</span>
                  </div>
                  <div className="text-xs text-zinc-500 mt-1">
                    Total: <strong className="text-zinc-900 font-mono">PHP {Number(o.total_amount).toLocaleString()}</strong> ·{" "}
                    Delivery: {o.shipping_address || "Showroom Pickup"}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded bg-zinc-100 text-[11px] font-bold uppercase">
                    {o.status.replace("_", " ")}
                  </span>
                  {hasPermission("orders:manage") && (
                    <>
                      {o.status === "pending" && (
                        <button
                          type="button"
                          onClick={() => updatePartOrderStatus(o.id, "confirmed")}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Confirm Order
                        </button>
                      )}
                      {["confirmed", "preparing"].includes(o.status) && (
                        <button
                          type="button"
                          onClick={() => updatePartOrderStatus(o.id, "ready_for_pickup")}
                          className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Mark Ready
                        </button>
                      )}
                      {o.status === "ready_for_pickup" && (
                        <button
                          type="button"
                          onClick={() => updatePartOrderStatus(o.id, "completed")}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Complete Release
                        </button>
                      )}
                      {!["completed", "cancelled"].includes(o.status) && (
                        <button
                          type="button"
                          onClick={() => updatePartOrderStatus(o.id, "cancelled")}
                          className="px-3 py-1.5 rounded-lg bg-[#D71920] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-3 border-t border-zinc-100">
                {o.progress_stages.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => openStageEditor(s)}
                    className="text-left p-3 rounded-lg border border-zinc-200 hover:border-[#D71920] bg-zinc-50/70 transition cursor-pointer"
                  >
                    <div className="flex justify-between text-[10px] font-bold uppercase text-zinc-500">
                      <span>Step {s.step_order}</span>
                      <span className="text-[#D71920]">{s.status.replace("_", " ")}</span>
                    </div>
                    <div className="text-xs font-semibold text-zinc-900 mt-1">{s.stage_label}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {reservations.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-mono text-xs font-bold text-[#D71920]">{r.reference_code}</div>
                  <div className="text-sm font-bold">{r.vehicle_title}</div>
                  <div className="text-xs text-zinc-500">
                    Customer: {r.customer_name} · Status: <strong className="uppercase">{r.status}</strong>
                  </div>
                </div>
              </div>

              <ProgressTracker stages={r.progress_stages} variant="light" />

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2">
                {r.progress_stages.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => openStageEditor(s)}
                    className="text-left p-3 rounded-lg border border-zinc-200 hover:border-[#D71920] bg-zinc-50/70 transition cursor-pointer"
                  >
                    <div className="flex justify-between text-[10px] font-bold uppercase text-zinc-500">
                      <span>
                        Step {s.step_order} · {s.owner_department}
                      </span>
                      <span className="text-[#D71920]">{s.status.replace("_", " ")}</span>
                    </div>
                    <div className="text-xs font-semibold text-zinc-900 mt-1">{s.stage_label}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {stageModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-md border border-zinc-200 p-6 text-xs shadow-2xl">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-zinc-200">
              <h3 className="font-display text-sm font-bold">Update Progress Milestone</h3>
              <button type="button" onClick={() => setStageModal(null)} className="cursor-pointer text-zinc-400 hover:text-zinc-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mb-3 font-semibold text-zinc-900">{stageModal.stage_label}</div>
            <form onSubmit={submitStageUpdate} className="space-y-3">
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Stage Status</label>
                <select
                  value={stageStatus}
                  onChange={(e) => setStageStatus(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 bg-white"
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Customer-Visible Notes</label>
                <textarea
                  rows={3}
                  value={stageNotes}
                  onChange={(e) => setStageNotes(e.target.value)}
                  placeholder="e.g., LTO OR/CR release scheduled for Friday"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-white font-bold uppercase tracking-wider cursor-pointer"
              >
                Save Progress Update
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === "part_orders" ? (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Parts & Accessories Orders Report"
          subtitle="Itemized order volume, fulfillment status, and customer order totals."
          requiredPermission="orders:manage"
          rows={partOrders}
          filePrefix="carpeso-part-orders"
          dateAccessor={(o) => o.created_at}
          statusAccessor={(o) => o.status}
          statusOptions={["pending", "confirmed", "preparing", "ready_for_pickup", "completed", "cancelled"]}
          buildSummary={(items) => {
            const totalRev = items
              .filter((o) => o.status !== "cancelled")
              .reduce((s, o) => s + Number(o.total_amount || 0), 0);
            const completed = items.filter((o) => o.status === "completed").length;
            const open = items.filter((o) => !["completed", "cancelled"].includes(o.status)).length;
            return [
              { label: "Total Orders", value: String(items.length) },
              { label: "Open Orders", value: String(open) },
              { label: "Completed", value: String(completed) },
              { label: "Gross Order Value", value: `PHP ${totalRev.toLocaleString()}` },
            ];
          }}
          columns={[
            { label: "Order Ref", value: (o) => o.reference_code },
            { label: "Customer", value: (o) => o.customer_name },
            { label: "Items Count", value: (o) => o.items.reduce((s, i) => s + i.quantity, 0) },
            {
              label: "Total (PHP)",
              value: (o) => Number(o.total_amount).toLocaleString(),
              csvValue: (o) => o.total_amount,
            },
            { label: "Fulfillment", value: (o) => o.shipping_address || "Showroom Pickup" },
            { label: "Status", value: (o) => o.status.replace("_", " ").toUpperCase() },
          ]}
        />
      ) : (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Purchase Progress & Fulfillment Tracker Report"
          subtitle="Milestone completion status across active vehicle acquisitions."
          rows={reservations}
          filePrefix="carpeso-fulfillment-progress"
          dateAccessor={(r) => r.created_at || r.preferred_date}
          statusAccessor={(r) => r.status}
          statusOptions={["pending", "confirmed", "completed", "cancelled"]}
          columns={[
            { label: "Reference", value: (r) => r.reference_code },
            { label: "Customer", value: (r) => r.customer_name },
            { label: "Vehicle", value: (r) => r.vehicle_title },
            {
              label: "Steps Completed",
              value: (r) =>
                `${r.progress_stages.filter((s) => s.status === "completed").length} / ${r.progress_stages.length}`,
            },
            { label: "Overall Status", value: (r) => r.status.toUpperCase() },
          ]}
        />
      )}
    </div>
  );
}
