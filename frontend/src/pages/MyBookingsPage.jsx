import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, CheckCircle2, Clock, Lock, Package, XCircle } from "lucide-react";
import { apiRequest } from "../services/api";

function StageTimeline({ stages }) {
  if (!stages || stages.length === 0) return null;
  return (
    <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
      <div className="text-[10px] font-bold uppercase tracking-widest text-[#858585]">
        Live Purchase Progress
      </div>
      <div className="space-y-2">
        {stages.map((s) => {
          const isDone = s.status === "completed";
          const isActive = s.status === "in_progress";
          return (
            <div
              key={s.id}
              className="flex items-start justify-between gap-2 bg-[#111111] px-3 py-2 border border-white/5 text-[11px]"
            >
              <div className="flex items-start gap-2">
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                ) : (
                  <Clock
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      isActive ? "text-amber-400" : "text-[#858585]"
                    }`}
                  />
                )}
                <div>
                  <div className={isDone ? "text-white font-semibold" : "text-[#858585]"}>
                    {s.step_order}. {s.stage_label}
                  </div>
                  {s.notes && <div className="text-[10px] text-[#858585]">{s.notes}</div>}
                </div>
              </div>
              <span
                className={`px-2 py-0.5 text-[9px] uppercase font-bold tracking-wider shrink-0 ${
                  isDone
                    ? "bg-emerald-500/20 text-emerald-300"
                    : isActive
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-white/5 text-[#858585]"
                }`}
              >
                {s.status.replace("_", " ")}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MyBookingsPage() {
  const [reservations, setReservations] = useState([]);
  const [resProgressMap, setResProgressMap] = useState({});
  const [appointments, setAppointments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAll() {
    setLoading(true);
    try {
      const [bookingsData, ordersData] = await Promise.all([
        apiRequest("/sales/my"),
        apiRequest("/orders/my"),
      ]);
      const resList = bookingsData.reservations || [];
      setReservations(resList);
      setAppointments(bookingsData.appointments || []);
      setOrders(ordersData || []);

      const progressEntries = await Promise.all(
        resList.map(async (r) => {
          const stages = await apiRequest(`/orders/reservations/${r.id}/progress`).catch(() => []);
          return [r.id, stages];
        })
      );
      setResProgressMap(Object.fromEntries(progressEntries));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCancelReservation(id) {
    try {
      await apiRequest(`/sales/my/reservations/${id}/cancel`, { method: "POST" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCancelAppointment(id) {
    try {
      await apiRequest(`/sales/my/appointments/${id}/cancel`, { method: "POST" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-[#D71920]">
            Customer Garage
          </div>
          <h1 className="text-3xl font-black uppercase tracking-tight mt-1">
            Reservations, Orders & Live Progress
          </h1>
        </div>
        <div className="flex gap-2">
          <Link
            to="/vehicles"
            className="px-4 py-2.5 bg-[#D71920] text-xs font-bold uppercase tracking-widest"
          >
            Vehicles
          </Link>
          <Link
            to="/parts"
            className="px-4 py-2.5 bg-[#1C1C1C] border border-white/15 text-xs font-bold uppercase tracking-widest"
          >
            Parts & Gear
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-[#D71920]/20 border border-[#D71920] text-xs text-white">{error}</div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs uppercase tracking-widest text-[#858585]">
          Loading your garage & orders...
        </div>
      ) : (
        <>
          {/* Vehicle Reservations + 5-Stage Progress */}
          <section className="space-y-4">
            <h2 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#D71920]" />
              Vehicle Reservations ({reservations.length})
            </h2>

            {reservations.length === 0 ? (
              <div className="bg-[#1C1C1C] border border-white/10 p-6 text-xs text-[#858585]">
                No vehicle reservations yet.
              </div>
            ) : (
              <div className="grid lg:grid-cols-2 gap-6">
                {reservations.map((r) => (
                  <div
                    key={r.id}
                    className="bg-[#1C1C1C] border border-white/10 p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[#D71920] font-bold">{r.reference_code}</span>
                        <span className="px-2.5 py-0.5 bg-[#111111] border border-white/15 uppercase text-[10px] font-bold">
                          {r.status}
                        </span>
                      </div>
                      <h3 className="text-lg font-black uppercase mt-2">{r.vehicle_label}</h3>
                      <div className="text-xs text-[#858585] mt-1">
                        Unit Price: PHP {Number(r.vehicle_price).toLocaleString()} · Hold Fee: PHP{" "}
                        {Number(r.reservation_fee).toLocaleString()}
                      </div>
                      {r.assignee_name && (
                        <div className="text-xs text-white mt-1.5">
                          Sales Advisor: <span className="text-[#D71920]">{r.assignee_name}</span>
                        </div>
                      )}

                      <StageTimeline stages={resProgressMap[r.id]} />
                    </div>

                    {(r.status === "pending" || r.status === "confirmed") && (
                      <button
                        onClick={() => handleCancelReservation(r.id)}
                        className="mt-4 self-start inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] hover:bg-[#D71920] border border-white/15 text-[11px] uppercase tracking-wider cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel Reservation
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Parts & Gear Orders + 4-Stage Fulfillment Tracker */}
          <section className="space-y-4">
            <h2 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
              <Package className="w-4 h-4 text-[#D71920]" />
              Parts & Gear Orders ({orders.length})
            </h2>

            {orders.length === 0 ? (
              <div className="bg-[#1C1C1C] border border-white/10 p-6 text-xs text-[#858585]">
                No parts orders placed yet.
              </div>
            ) : (
              <div className="grid lg:grid-cols-2 gap-6">
                {orders.map((o) => (
                  <div key={o.id} className="bg-[#1C1C1C] border border-white/10 p-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[#D71920] font-bold">{o.order_number}</span>
                      <span className="px-2.5 py-0.5 bg-[#111111] border border-white/15 uppercase text-[10px] font-bold">
                        {o.status}
                      </span>
                    </div>

                    <div className="mt-2 text-lg font-black text-white">
                      PHP {Number(o.total_amount).toLocaleString()}
                    </div>
                    <div className="text-[11px] text-[#858585] uppercase">
                      {o.fulfillment_method} · {o.payment_method.replace("_", " ")} ·{" "}
                      {new Date(o.created_at).toLocaleDateString()}
                    </div>

                    <div className="mt-3 space-y-1 border-t border-white/10 pt-2.5 text-xs">
                      {o.items.map((item) => (
                        <div key={item.id} className="flex justify-between text-[#858585]">
                          <span>
                            {item.quantity}x {item.part_name}
                          </span>
                          <span className="text-white font-mono">
                            PHP {Number(item.subtotal).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>

                    <StageTimeline stages={o.progress_stages} />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Appointments */}
          <section className="space-y-4">
            <h2 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#D71920]" />
              Viewing & Test-Drive Appointments ({appointments.length})
            </h2>

            {appointments.length === 0 ? (
              <div className="bg-[#1C1C1C] border border-white/10 p-6 text-xs text-[#858585]">
                No viewing or test-drive appointments scheduled.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {appointments.map((a) => (
                  <div
                    key={a.id}
                    className="bg-[#1C1C1C] border border-white/10 p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[#D71920] font-bold">{a.reference_code}</span>
                        <span className="px-2.5 py-0.5 bg-[#111111] border border-white/15 uppercase text-[10px] font-bold">
                          {a.status}
                        </span>
                      </div>
                      <h3 className="text-lg font-black uppercase mt-2">{a.vehicle_label}</h3>
                      <div className="text-xs text-white mt-1">
                        {a.appointment_type === "test_drive" ? "Test Drive" : "Showroom Viewing"} ·{" "}
                        {new Date(a.scheduled_at).toLocaleString()}
                      </div>
                    </div>

                    {(a.status === "pending" || a.status === "confirmed") && (
                      <button
                        onClick={() => handleCancelAppointment(a.id)}
                        className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] hover:bg-[#D71920] border border-white/15 text-[11px] uppercase tracking-wider cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel Appointment
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
