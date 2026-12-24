import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Lock, XCircle } from "lucide-react";
import { apiRequest } from "../services/api";

export function MyBookingsPage() {
  const [reservations, setReservations] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadBookings() {
    setLoading(true);
    try {
      const data = await apiRequest("/sales/my");
      setReservations(data.reservations || []);
      setAppointments(data.appointments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBookings();
  }, []);

  async function handleCancelReservation(id) {
    try {
      await apiRequest(`/sales/my/reservations/${id}/cancel`, { method: "POST" });
      loadBookings();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCancelAppointment(id) {
    try {
      await apiRequest(`/sales/my/appointments/${id}/cancel`, { method: "POST" });
      loadBookings();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-[#D71920]">
            Customer Garage
          </div>
          <h1 className="text-3xl font-black uppercase tracking-tight mt-1">
            My Reservations & Appointments
          </h1>
        </div>
        <Link
          to="/vehicles"
          className="px-4 py-2.5 bg-[#D71920] text-xs font-bold uppercase tracking-widest"
        >
          Browse Showroom
        </Link>
      </div>

      {error && (
        <div className="p-3 bg-[#D71920]/20 border border-[#D71920] text-xs text-white">{error}</div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs uppercase tracking-widest text-[#858585]">
          Loading your bookings...
        </div>
      ) : (
        <>
          <section className="space-y-4">
            <h2 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#D71920]" />
              Vehicle Reservations ({reservations.length})
            </h2>

            {reservations.length === 0 ? (
              <div className="bg-[#1C1C1C] border border-white/10 p-6 text-xs text-[#858585]">
                You have no vehicle reservations yet.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {reservations.map((r) => (
                  <div
                    key={r.id}
                    className="bg-[#1C1C1C] border border-white/10 p-5 flex flex-col justify-between gap-4"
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
                        {Number(r.reservation_fee).toLocaleString()} ({r.preferred_payment_method.replace("_", " ")})
                      </div>
                      {r.assignee_name && (
                        <div className="text-xs text-white mt-2">
                          Sales Advisor: <span className="text-[#D71920]">{r.assignee_name}</span>
                        </div>
                      )}
                      {r.sales_notes && (
                        <div className="mt-2 p-2.5 bg-[#111111] text-[11px] text-[#858585]">
                          Sales Note: {r.sales_notes}
                        </div>
                      )}
                    </div>

                    {(r.status === "pending" || r.status === "confirmed") && (
                      <button
                        onClick={() => handleCancelReservation(r.id)}
                        className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] hover:bg-[#D71920] border border-white/15 text-[11px] uppercase tracking-wider cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel Reservation
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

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
                      {a.assignee_name && (
                        <div className="text-xs text-[#858585] mt-1">
                          Assigned Advisor: {a.assignee_name}
                        </div>
                      )}
                      {a.sales_notes && (
                        <div className="mt-2 p-2.5 bg-[#111111] text-[11px] text-[#858585]">
                          Sales Note: {a.sales_notes}
                        </div>
                      )}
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
