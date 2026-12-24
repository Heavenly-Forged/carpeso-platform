import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiRequest } from "../services/api";

export function SalesManagePage() {
  const [tab, setTab] = useState("reservations");
  const [reservations, setReservations] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [staff, setStaff] = useState([]);
  const [banner, setBanner] = useState({ type: "", text: "" });

  async function loadAll() {
    try {
      const [resData, aptData, staffData] = await Promise.all([
        apiRequest("/sales/manage/reservations"),
        apiRequest("/sales/manage/appointments"),
        apiRequest("/sales/manage/staff").catch(() => []),
      ]);
      setReservations(resData);
      setAppointments(aptData);
      setStaff(staffData);
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function updateReservation(id, patch) {
    try {
      await apiRequest(`/sales/manage/reservations/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setBanner({ type: "success", text: "Reservation updated." });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function updateAppointment(id, patch) {
    try {
      await apiRequest(`/sales/manage/appointments/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setBanner({ type: "success", text: "Appointment updated." });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tight">Sales & Customer Bookings</h2>
          <p className="text-xs text-[#858585]">
            Review vehicle reservation locks, confirm test drives, and assign sales advisors.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab("reservations")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
              tab === "reservations"
                ? "bg-[#111111] text-white border-[#111111]"
                : "bg-white text-[#111111] border-black/15"
            }`}
          >
            Reservations ({reservations.length})
          </button>
          <button
            onClick={() => setTab("appointments")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
              tab === "appointments"
                ? "bg-[#111111] text-white border-[#111111]"
                : "bg-white text-[#111111] border-black/15"
            }`}
          >
            Appointments ({appointments.length})
          </button>
        </div>
      </div>

      {banner.text && (
        <div
          className={`p-3 text-xs border flex justify-between ${
            banner.type === "error"
              ? "bg-[#D71920]/10 border-[#D71920] text-[#D71920]"
              : "bg-emerald-50 border-emerald-600 text-emerald-900"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner({ type: "", text: "" })} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {tab === "reservations" && (
        <div className="bg-white border border-black/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                <th className="py-3 px-4">Ref / Date</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Vehicle</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Advisor</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {reservations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#858585]">
                    No reservations submitted yet.
                  </td>
                </tr>
              ) : (
                reservations.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-[#D71920]">{r.reference_code}</div>
                      <div className="text-[11px] text-[#858585]">
                        {new Date(r.created_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold">{r.customer_name}</div>
                      <div className="text-[11px] text-[#858585]">{r.customer_email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold">{r.vehicle_label}</div>
                      <div className="text-[11px] text-[#858585]">
                        PHP {Number(r.vehicle_price).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3 px-4 uppercase text-[11px]">
                      {r.preferred_payment_method.replace("_", " ")}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={r.assigned_to || ""}
                        onChange={(e) =>
                          updateReservation(r.id, { assigned_to: e.target.value || null })
                        }
                        className="px-2 py-1 border border-black/15 bg-white text-[11px]"
                      >
                        <option value="">Unassigned</option>
                        {staff.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.full_name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={r.status}
                        onChange={(e) => updateReservation(r.id, { status: e.target.value })}
                        className="px-2.5 py-1 border border-black/15 bg-[#F2F2F2] uppercase text-[11px] font-bold"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed (Sold)</option>
                        <option value="rejected">Rejected</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "appointments" && (
        <div className="bg-white border border-black/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                <th className="py-3 px-4">Ref / Type</th>
                <th className="py-3 px-4">Scheduled</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Vehicle</th>
                <th className="py-3 px-4">Advisor</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {appointments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#858585]">
                    No appointments scheduled yet.
                  </td>
                </tr>
              ) : (
                appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-[#D71920]">{a.reference_code}</div>
                      <div className="uppercase text-[10px] font-bold">
                        {a.appointment_type.replace("_", " ")}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      {new Date(a.scheduled_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold">{a.customer_name}</div>
                      <div className="text-[11px] text-[#858585]">{a.customer_email}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold">{a.vehicle_label}</td>
                    <td className="py-3 px-4">
                      <select
                        value={a.assigned_to || ""}
                        onChange={(e) =>
                          updateAppointment(a.id, { assigned_to: e.target.value || null })
                        }
                        className="px-2 py-1 border border-black/15 bg-white text-[11px]"
                      >
                        <option value="">Unassigned</option>
                        {staff.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.full_name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={a.status}
                        onChange={(e) => updateAppointment(a.id, { status: e.target.value })}
                        className="px-2.5 py-1 border border-black/15 bg-[#F2F2F2] uppercase text-[11px] font-bold"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="no_show">No Show</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
