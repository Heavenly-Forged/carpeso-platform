import { useEffect, useState } from "react";
import { FileSpreadsheet, X } from "lucide-react";
import { apiRequest } from "../services/api";
import { ResponsiveTable } from "../components/ResponsiveTable";
import { useAuth } from "../context/AuthContext";
import { StatusBadge } from "../components/StatusBadge";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useRefreshOnFocus } from "../hooks/useRefreshOnFocus";
import { PAYMENT_METHODS, formatDate, peso } from "../utils/format";
import { ReportModal } from "../components/ReportModal";

export function SalesManagePage() {
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState("reservations");
  const [reservations, setReservations] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);

  const [banner, setBanner] = useState({ type: "", text: "" });
  const [closing, setClosing] = useState(null);

  async function loadAll() {
    try {
      const [resData, appData] = await Promise.all([
        hasPermission("reservations:manage") ? apiRequest("/sales/manage/reservations") : [],
        hasPermission("appointments:manage") ? apiRequest("/sales/manage/appointments") : [],
      ]);
      setReservations(resData);
      setAppointments(appData);
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useRefreshOnFocus(loadAll);

  async function updateStatus(kind, id, status) {
    try {
      const updated = await apiRequest(`/sales/manage/${kind}/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setBanner({ type: "success", text: `${updated.reference_code} is now ${status}.` });
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
    loadAll();
  }
  const updateReservationStatus = (id, status) => updateStatus("reservations", id, status);
  const updateAppointmentStatus = (id, status) => updateStatus("appointments", id, status);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Sales, Reservations & Showroom Appointments
          </h2>
          <p className="text-xs text-zinc-500">
            Confirm customer unit locks, test drives, and showroom consultations.
          </p>
        </div>

        {(hasPermission("reservations:manage") || hasPermission("appointments:manage")) && (
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#D71920]" />
            Generate {tab === "reservations" ? "Reservations" : "Appointments"} Report
          </button>
        )}
      </div>

      {banner.text && (
        <div
          role="status"
          className={`p-3.5 rounded-lg text-xs border flex justify-between items-center ${
            banner.type === "error"
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-900"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setBanner({ type: "", text: "" })} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("reservations")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
            tab === "reservations"
              ? "bg-zinc-900 text-white border-zinc-900"
              : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300"
          }`}
        >
          Vehicle Reservations ({reservations.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("appointments")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
            tab === "appointments"
              ? "bg-zinc-900 text-white border-zinc-900"
              : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300"
          }`}
        >
          Showroom Appointments ({appointments.length})
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-zinc-500">Loading sales queues...</div>
      ) : tab === "reservations" ? (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
          <ResponsiveTable>
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Ref #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Vehicle</th>
                <th className="py-3 px-4">Reserved On</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {reservations.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#D71920]">{r.reference_code}</td>
                  <td className="py-3 px-4">
                    <div>
                    <div className="font-semibold">{r.customer_name}</div>
                    <div className="text-[11px] text-zinc-500">{r.customer_email}</div>
                    {r.customer_phone && <div className="text-[11px] text-zinc-500">{r.customer_phone}</div>}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold">{r.vehicle_label}</div>
                    <div className="text-[11px] font-mono text-zinc-500">
                      PHP {Number(r.vehicle_price).toLocaleString()}
                    </div>
                  </td>
                  <td className="py-3 px-4">{formatDate(r.created_at)}</td>
                  <td className="py-3 px-4">
                    <div>
                      <StatusBadge payment status={r.payment_status} variant="light" />
                      <div className="text-[11px] text-zinc-500 mt-1">
                        {PAYMENT_METHODS[r.preferred_payment_method]}
                      </div>
                      {["pending", "confirmed"].includes(r.status) && Number(r.balance) > 0 && (
                        <div className="text-[11px] text-zinc-500">
                          Paid {peso(r.amount_paid)}, {peso(r.balance)} left
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4"><StatusBadge status={r.status} variant="light" /></td>
                  <td className="py-3 px-4 text-right space-x-1.5">
                    {r.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateReservationStatus(r.id, "confirmed")}
                          className="px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Confirm Lock
                        </button>
                        <button
                          type="button"
                          onClick={() => setClosing({ kind: "reservations", id: r.id, status: "rejected", name: `${r.reference_code}, ${r.vehicle_label}`, verb: "Reject", noun: "reservation" })}
                          className="px-2.5 py-1 rounded bg-[#D71920] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {r.status === "confirmed" && (
                      <>
                        <button
                          type="button"
                          disabled={r.payment_status !== "verified"}
                          title={r.payment_status === "verified" ? undefined : "Available once Accounting verifies the full price"}
                          onClick={() => updateReservationStatus(r.id, "completed")}
                          className="px-2.5 py-1 rounded bg-zinc-900 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Mark Released
                        </button>
                        <button
                          type="button"
                          onClick={() => setClosing({ kind: "reservations", id: r.id, status: "cancelled", name: `${r.reference_code}, ${r.vehicle_label}`, verb: "Cancel", noun: "reservation", paid: Number(r.amount_paid) })}
                          className="px-2.5 py-1 rounded bg-[#D71920] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                        {r.payment_status !== "verified" && (
                          <div className="text-[11px] text-zinc-500 mt-1">Release needs full payment</div>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
          <ResponsiveTable>
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Ref #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Type & Vehicle</th>
                <th className="py-3 px-4">Scheduled At</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {appointments.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#D71920]">{a.reference_code}</td>
                  <td className="py-3 px-4">
                    <div>
                    <div className="font-semibold">{a.customer_name}</div>
                    <div className="text-[11px] text-zinc-500">{a.customer_email}</div>
                    {a.customer_phone && <div className="text-[11px] text-zinc-500">{a.customer_phone}</div>}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="uppercase font-semibold">{a.appointment_type.replaceAll("_", " ")}</div>
                    <div className="text-[11px] text-zinc-500">{a.vehicle_label}</div>
                  </td>
                  <td className="py-3 px-4">{new Date(a.scheduled_at).toLocaleString()}</td>
                  <td className="py-3 px-4"><StatusBadge status={a.status} variant="light" /></td>
                  <td className="py-3 px-4 text-right space-x-1.5">
                    {a.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateAppointmentStatus(a.id, "confirmed")}
                          className="px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setClosing({ kind: "appointments", id: a.id, status: "cancelled", name: `${a.reference_code}, ${a.vehicle_label}`, verb: "Cancel", noun: "appointment" })}
                          className="px-2.5 py-1 rounded bg-[#D71920] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {a.status === "confirmed" && (
                      <button
                        type="button"
                        onClick={() => updateAppointmentStatus(a.id, "completed")}
                        className="px-2.5 py-1 rounded bg-zinc-900 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Mark Completed
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(closing)}
        variant="light"
        title={`${closing?.verb} this ${closing?.noun}?`}
        message={`${closing?.name}. ${
          closing?.kind === "reservations" ? "The unit becomes available to other customers. " : ""
        }${closing?.paid ? `The customer has paid ${peso(closing.paid)}, so arrange a refund. ` : ""}The customer will see this change, and it cannot be undone.`}
        confirmLabel={`Yes, ${closing?.verb.toLowerCase()}`}
        cancelLabel="Go back"
        onConfirm={() => {
          updateStatus(closing.kind, closing.id, closing.status);
          setClosing(null);
        }}
        onCancel={() => setClosing(null)}
      />

      {tab === "reservations" ? (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Vehicle Reservations & Unit Lock Report"
          subtitle="Filtered report of showroom unit reservations and release pipeline."
          requiredPermission="reservations:manage"
          rows={reservations}
          filePrefix="carpeso-vehicle-reservations"
          dateAccessor={(r) => r.created_at}
          statusAccessor={(r) => r.status}
          statusOptions={["pending", "confirmed", "completed", "rejected", "cancelled"]}
          buildSummary={(items) => {
            const totalVal = items.reduce((s, r) => s + Number(r.vehicle_price || 0), 0);
            const confirmed = items.filter((r) => r.status === "confirmed").length;
            const released = items.filter((r) => r.status === "completed").length;
            return [
              { label: "Total Reservations", value: String(items.length) },
              { label: "Confirmed Locks", value: String(confirmed) },
              { label: "Units Released", value: String(released) },
              { label: "Pipeline Value", value: `PHP ${totalVal.toLocaleString()}` },
            ];
          }}
          columns={[
            { label: "Reference", value: (r) => r.reference_code },
            { label: "Customer", value: (r) => r.customer_name },
            { label: "Email", value: (r) => r.customer_email },
            { label: "Vehicle", value: (r) => r.vehicle_label },
            {
              label: "Unit Price (PHP)",
              value: (r) => Number(r.vehicle_price).toLocaleString(),
              csvValue: (r) => r.vehicle_price,
            },
            { label: "Reserved On", value: (r) => formatDate(r.created_at) },
            { label: "Payment", value: (r) => r.payment_status.toUpperCase() },
            { label: "Status", value: (r) => r.status.toUpperCase() },
          ]}
        />
      ) : (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Customer Showroom Appointments Report"
          subtitle="Schedule and completion summary for test drives and showroom consultations."
          requiredPermission="appointments:manage"
          rows={appointments}
          filePrefix="carpeso-appointments"
          dateAccessor={(a) => a.scheduled_at}
          statusAccessor={(a) => a.status}
          statusOptions={["pending", "confirmed", "completed", "cancelled"]}
          categoryLabel="Appointment Type"
          categoryAccessor={(a) => a.appointment_type}
          categoryOptions={["test_drive", "viewing"]}
          columns={[
            { label: "Reference", value: (a) => a.reference_code },
            { label: "Customer", value: (a) => a.customer_name },
            { label: "Type", value: (a) => a.appointment_type.replaceAll("_", " ").toUpperCase() },
            { label: "Vehicle", value: (a) => a.vehicle_label },
            { label: "Scheduled At", value: (a) => new Date(a.scheduled_at).toLocaleString() },
            { label: "Status", value: (a) => a.status.toUpperCase() },
          ]}
        />
      )}
    </div>
  );
}
