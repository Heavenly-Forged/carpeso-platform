import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Lock,
  Package,
  X,
  XCircle,
} from "lucide-react";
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
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Payment proof modal state
  const [payModal, setPayModal] = useState(null); // { target_type, id, code, defaultAmount, defaultMethod }
  const [refNumber, setRefNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [payMethod, setPayMethod] = useState("bank_transfer");
  const [proofUrl, setProofUrl] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [bookingsData, ordersData, acctData] = await Promise.all([
        apiRequest("/sales/my"),
        apiRequest("/orders/my"),
        apiRequest("/accounting/my"),
      ]);
      const resList = bookingsData.reservations || [];
      setReservations(resList);
      setAppointments(bookingsData.appointments || []);
      setOrders(ordersData || []);
      setPayments(acctData.payments || []);
      setInvoices(acctData.invoices || []);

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

  function openPaymentModal(targetType, id, code, defaultAmount, defaultMethod) {
    setPayModal({ target_type: targetType, id, code });
    setRefNumber("");
    setAmount(String(defaultAmount));
    setPayMethod(defaultMethod || "bank_transfer");
    setProofUrl("");
    setPayNotes("");
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();
    if (!payModal) return;
    setSubmittingPay(true);
    setError("");
    try {
      await apiRequest("/accounting/my/payments", {
        method: "POST",
        body: JSON.stringify({
          target_type: payModal.target_type,
          reservation_id: payModal.target_type === "reservation" ? payModal.id : null,
          part_order_id: payModal.target_type === "part_order" ? payModal.id : null,
          reference_number: refNumber,
          amount: Number(amount),
          payment_method: payMethod,
          proof_url: proofUrl || null,
          notes: payNotes || null,
        }),
      });
      setPayModal(null);
      loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingPay(false);
    }
  }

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
            Reservations, Orders & Receipts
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
          Loading your garage & records...
        </div>
      ) : (
        <>
          {/* Vehicle Reservations */}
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

                    {r.status !== "cancelled" && r.status !== "rejected" && (
                      <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap gap-2">
                        <button
                          onClick={() =>
                            openPaymentModal(
                              "reservation",
                              r.id,
                              r.reference_code,
                              r.reservation_fee,
                              r.preferred_payment_method
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#D71920] hover:bg-[#b5141a] text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" /> Submit Payment Proof
                        </button>

                        {(r.status === "pending" || r.status === "confirmed") && (
                          <button
                            onClick={() => handleCancelReservation(r.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] hover:bg-white/10 border border-white/15 text-[11px] uppercase tracking-wider cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Parts & Gear Orders */}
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
                  <div
                    key={o.id}
                    className="bg-[#1C1C1C] border border-white/10 p-5 flex flex-col justify-between"
                  >
                    <div>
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

                    {o.status !== "cancelled" && (
                      <div className="mt-4 pt-3 border-t border-white/10">
                        <button
                          onClick={() =>
                            openPaymentModal(
                              "part_order",
                              o.id,
                              o.order_number,
                              o.total_amount,
                              o.payment_method
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#D71920] hover:bg-[#b5141a] text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" /> Submit Payment Proof
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Official Receipts & Payment Submissions */}
          <section className="grid lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D71920]" />
                Official Invoices & Receipts ({invoices.length})
              </h2>
              {invoices.length === 0 ? (
                <div className="bg-[#1C1C1C] border border-white/10 p-5 text-xs text-[#858585]">
                  Official receipts appear here once Accounting verifies your payment.
                </div>
              ) : (
                <div className="space-y-3">
                  {invoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="bg-[#1C1C1C] border border-emerald-500/30 p-4 text-xs space-y-1.5"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-mono font-bold text-emerald-400">
                          {inv.invoice_number}
                        </span>
                        <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] uppercase font-bold">
                          {inv.status}
                        </span>
                      </div>
                      <div className="text-white font-bold">
                        PHP {Number(inv.total_amount).toLocaleString()} (Ref: {inv.target_code})
                      </div>
                      <div className="text-[11px] text-[#858585]">
                        Subtotal: PHP {Number(inv.subtotal).toLocaleString()} · 12% VAT: PHP{" "}
                        {Number(inv.tax_amount).toLocaleString()} · Issued{" "}
                        {new Date(inv.issued_at).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#D71920]" />
                Submitted Payment Proofs ({payments.length})
              </h2>
              {payments.length === 0 ? (
                <div className="bg-[#1C1C1C] border border-white/10 p-5 text-xs text-[#858585]">
                  No payment proofs submitted yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="bg-[#1C1C1C] border border-white/10 p-4 text-xs space-y-1"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-mono font-bold text-white">
                          Ref #{p.reference_number}
                        </span>
                        <span className="px-2 py-0.5 bg-[#111111] border border-white/15 uppercase text-[10px] font-bold">
                          {p.status}
                        </span>
                      </div>
                      <div className="text-[#858585]">
                        {p.target_code} · PHP {Number(p.amount).toLocaleString()} (
                        {p.payment_method.replace("_", " ")})
                      </div>
                      {p.review_notes && (
                        <div className="text-[11px] text-amber-300">Note: {p.review_notes}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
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

      {/* Payment Proof Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#1C1C1C] border border-white/15 w-full max-w-md p-6 text-xs">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-white/10">
              <h3 className="text-sm font-black uppercase tracking-wider">
                Submit Payment Proof — {payModal.code}
              </h3>
              <button onClick={() => setPayModal(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-3.5">
              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1">
                  Payment Method
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                >
                  <option value="bank_transfer">Bank Transfer (BDO / BPI / UnionBank)</option>
                  <option value="gcash">GCash / Maya</option>
                  <option value="cash">Cashier Receipt</option>
                  <option value="financing">Bank PO / Financing Approval</option>
                </select>
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1">
                  Transaction / Reference Number *
                </label>
                <input
                  required
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value)}
                  placeholder="e.g. BDO-2026-9981234"
                  className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1">
                  Amount Paid (PHP) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1">
                  Receipt Screenshot URL (Optional)
                </label>
                <input
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1">
                  Notes (Optional)
                </label>
                <input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Sender account name or bank branch..."
                  className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submittingPay}
                className="w-full py-3 bg-[#D71920] hover:bg-[#b5141a] font-bold uppercase tracking-widest cursor-pointer"
              >
                {submittingPay ? "Submitting..." : "Send to Accounting"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
