import { useEffect, useState } from "react";
import { FileSpreadsheet, X } from "lucide-react";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { ProgressTracker } from "../components/ProgressTracker";
import { StatusBadge } from "../components/StatusBadge";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useRefreshOnFocus } from "../hooks/useRefreshOnFocus";
import { peso } from "../utils/format";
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

  const [cancelTarget, setCancelTarget] = useState(null);

  async function loadAll() {
    try {
      const [ordersData, resData] = await Promise.all([
        apiRequest("/orders/manage/part-orders"),
        apiRequest("/sales/manage/reservations"),
      ]);
      setPartOrders(ordersData);
      setReservations(resData);
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);
  useRefreshOnFocus(loadAll);

  async function updatePartOrderStatus(id, status) {
    try {
      await apiRequest(`/orders/manage/part-orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setBanner({ type: "success", text: `Order updated to ${status.replaceAll("_", " ")}.` });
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
      await apiRequest(`/orders/manage/progress/${stageModal.id}`, {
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

      <div className="flex flex-wrap gap-2">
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
          {partOrders.length === 0 && <p className="py-10 text-center text-xs text-zinc-500">No parts orders yet.</p>}
          {partOrders.map((o) => (
            <div key={o.id} className="bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="font-mono text-xs font-bold text-[#D71920]">{o.order_number}</div>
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
                  <StatusBadge status={o.status} variant="light" />
                  {o.status !== "cancelled" && (
                    <StatusBadge payment status={o.payment_status} variant="light" />
                  )}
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
                          onClick={() => updatePartOrderStatus(o.id, "ready")}
                          className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Mark Ready
                        </button>
                      )}
                      {o.status === "ready" && (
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
                          onClick={() => setCancelTarget(o)}
                          className="px-3 py-1.5 rounded-lg bg-[#D71920] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <ul className="space-y-1 text-xs text-zinc-700">
                {o.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-2.5">
                    {i.image_url && (
                      <img src={i.image_url} alt="" className="w-9 h-9 rounded object-cover bg-zinc-100 shrink-0" />
                    )}
                    <span className="min-w-0">
                      {i.quantity} × {i.part_name}{" "}
                      <span className="font-mono text-zinc-500">{i.part_sku}</span>
                    </span>
                    <span className="ml-auto font-mono whitespace-nowrap">{peso(i.subtotal)}</span>
                  </li>
                ))}
                {o.customer_notes && <li className="text-zinc-500">Customer note: {o.customer_notes}</li>}
              </ul>

              <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-2 pt-3 border-t border-zinc-100">
                {o.progress_stages.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => openStageEditor(s)}
                    className="text-left p-3 rounded-lg border border-zinc-200 hover:border-[#D71920] bg-zinc-50/70 transition cursor-pointer"
                  >
                    <div className="flex justify-between text-[10px] font-bold uppercase text-zinc-500">
                      <span>Step {s.step_order}</span>
                      <span className="text-[#D71920]">{s.status.replaceAll("_", " ")}</span>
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
          {reservations.length === 0 && <p className="py-10 text-center text-xs text-zinc-500">No reservations yet.</p>}
          {reservations.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-zinc-200 p-5 space-y-4">
              <div className="flex items-start gap-4">
                {r.vehicle_image && (
                  <img src={r.vehicle_image} alt="" className="w-20 h-14 rounded-lg object-cover bg-zinc-100 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold text-[#D71920]">{r.reference_code}</div>
                  <div className="text-sm font-bold">{r.vehicle_label}</div>
                  <div className="text-xs text-zinc-500">
                    Customer: {r.customer_name}
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <StatusBadge status={r.status} variant="light" />
                    <StatusBadge payment status={r.payment_status} variant="light" />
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
                      <span className="text-[#D71920]">{s.status.replaceAll("_", " ")}</span>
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
        <div className="modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="modal-panel bg-white rounded-xl w-full max-w-md border border-zinc-200 p-6 text-xs shadow-2xl">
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

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        variant="light"
        title="Cancel this order?"
        message={`${cancelTarget?.order_number} for ${cancelTarget?.customer_name} will be cancelled and its items returned to stock. This cannot be undone.${
          cancelTarget?.payment_status === "verified" ? " The customer has already paid, so arrange a refund." : ""
        }`}
        confirmLabel="Yes, cancel order"
        cancelLabel="Keep order"
        onConfirm={() => {
          updatePartOrderStatus(cancelTarget.id, "cancelled");
          setCancelTarget(null);
        }}
        onCancel={() => setCancelTarget(null)}
      />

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
          statusOptions={["pending", "confirmed", "preparing", "ready", "completed", "cancelled"]}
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
            { label: "Order Ref", value: (o) => o.order_number },
            { label: "Customer", value: (o) => o.customer_name },
            { label: "Items Count", value: (o) => o.items.reduce((s, i) => s + i.quantity, 0) },
            {
              label: "Total (PHP)",
              value: (o) => Number(o.total_amount).toLocaleString(),
              csvValue: (o) => o.total_amount,
            },
            { label: "Fulfillment", value: (o) => o.shipping_address || "Showroom Pickup" },
            { label: "Status", value: (o) => o.status.replaceAll("_", " ").toUpperCase() },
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
          dateAccessor={(r) => r.created_at}
          statusAccessor={(r) => r.status}
          statusOptions={["pending", "confirmed", "completed", "rejected", "cancelled"]}
          columns={[
            { label: "Reference", value: (r) => r.reference_code },
            { label: "Customer", value: (r) => r.customer_name },
            { label: "Vehicle", value: (r) => r.vehicle_label },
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
