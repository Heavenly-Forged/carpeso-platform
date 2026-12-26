import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download, FileText, Info, Upload, User, X } from "lucide-react";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { ProgressTracker } from "../components/ProgressTracker";
import { downloadInvoicePdf } from "../utils/invoicePdf";

export function MyBookingsPage() {
  const { user } = useAuth();
  const location = useLocation();
  const [reservations, setReservations] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: "", text: "" });

  const [payModal, setPayModal] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [payStep, setPayStep] = useState(1);
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [instructions, setInstructions] = useState(null);
  const [detailItem, setDetailItem] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ full_name: "", phone: "", address: "" });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: "", text: "" });
  const [pwdForm, setPwdForm] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const [pwdSaving, setPwdSaving] = useState(false);
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [transactionRef, setTransactionRef] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);

  const [selectedInvoice, setSelectedInvoice] = useState(null);

  async function loadAll() {
    setLoading(true);
    const errors = [];

    const [salesRes, ordersRes, acctRes] = await Promise.allSettled([
      apiRequest("/sales/my"),
      apiRequest("/orders/my"),
      apiRequest("/accounting/my"),
      apiRequest("/accounting/payment-instructions").catch(() => null),
    ]);

    if (salesRes.status === "fulfilled") {
      const data = salesRes.value;
      if (Array.isArray(data)) {
        setReservations(data);
        setAppointments([]);
      } else {
        setReservations(Array.isArray(data?.reservations) ? data.reservations : []);
        setAppointments(Array.isArray(data?.appointments) ? data.appointments : []);
      }
    } else {
      errors.push(`Sales: ${salesRes.reason?.message || "Failed to load"}`);
    }

    if (ordersRes.status === "fulfilled") {
      const data = ordersRes.value;
      setOrders(Array.isArray(data) ? data : data?.part_orders || []);
    } else {
      errors.push(`Orders: ${ordersRes.reason?.message || "Failed to load"}`);
    }

    if (acctRes.status === "fulfilled") {
      const data = acctRes.value;
      if (Array.isArray(data)) {
        setPayments(data);
        setInvoices([]);
      } else {
        setPayments(Array.isArray(data?.payments) ? data.payments : []);
        setInvoices(Array.isArray(data?.invoices) ? data.invoices : []);
      }
    } else {
      errors.push(`Accounting: ${acctRes.reason?.message || "Failed to load"}`);
    }

    if (errors.length > 0) {
      setBanner({ type: "error", text: errors.join(" · ") });
    } else {
      setBanner({ type: "", text: "" });
    }

    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!loading && location.hash) {
      const targetId = location.hash.replace("#", "");
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }, [loading, location.hash]);

  async function cancelReservation(id) {
    try {
      await apiRequest(`/sales/my/reservations/${id}/cancel`, { method: "POST" });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function cancelAppointment(id) {
    try {
      await apiRequest(`/sales/my/appointments/${id}/cancel`, { method: "POST" });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  function getLatestPayment(targetType, targetId) {
    return payments.find((p) => {
      if (p.target_type !== targetType) return false;
      if (targetType === "reservation") {
        return String(p.reservation_id || p.target_id || "") === String(targetId);
      }
      return String(p.part_order_id || p.target_id || "") === String(targetId);
    });
  }

  function openPaymentModal({ targetType, targetId, targetLabel, defaultAmount }) {
    setPayModal({ targetType, targetId, targetLabel });
    setAmount(defaultAmount ? String(defaultAmount) : "");
    setPaymentMethod("bank_transfer");
    setTransactionRef("");
    setProofUrl("");
    setPayStep(1);
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setPayNotes("");
  }

  function openProfileModal() {
    setProfileForm({
      full_name: user?.full_name || "",
      phone: user?.phone || "",
      address: user?.address || "",
    });
    setPwdForm({ current_password: "", new_password: "", confirm_password: "" });
    setProfileMsg({ type: "", text: "" });
    setProfileOpen(true);
  }

  async function handleProfileSave(e) {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg({ type: "", text: "" });
    try {
      await apiRequest("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          full_name: profileForm.full_name.trim(),
          phone: profileForm.phone.trim() || null,
          address: profileForm.address.trim() || null,
        }),
      });
      setProfileMsg({ type: "success", text: "Profile updated across your account." });
      await loadAll();
    } catch (err) {
      setProfileMsg({ type: "error", text: err.message });
    } finally {
      setProfileSaving(false);
    }
  }

  async function handlePasswordChange(e) {
    e.preventDefault();
    if (pwdForm.new_password.length < 8) {
      setProfileMsg({ type: "error", text: "New password must be at least 8 characters." });
      return;
    }
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      setProfileMsg({ type: "error", text: "New password and confirmation do not match." });
      return;
    }
    setPwdSaving(true);
    setProfileMsg({ type: "", text: "" });
    try {
      await apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: pwdForm.current_password,
          new_password: pwdForm.new_password,
        }),
      });
      setPwdForm({ current_password: "", new_password: "", confirm_password: "" });
      setProfileMsg({ type: "success", text: "Password changed successfully." });
    } catch (err) {
      setProfileMsg({ type: "error", text: err.message });
    } finally {
      setPwdSaving(false);
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      if (cancelTarget.kind === "reservation") {
        await cancelReservation(cancelTarget.id);
      } else {
        await apiRequest(`/orders/my/part-orders/${cancelTarget.id}/cancel`, { method: "POST" });
        await loadAll();
      }
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  }

  async function submitPaymentProof(e) {
    e.preventDefault();
    if (!payModal) return;
    setSubmittingPay(true);
    try {
      await apiRequest("/accounting/my/payments", {
        method: "POST",
        body: JSON.stringify({
          target_type: payModal.targetType,
          reservation_id: payModal.targetType === "reservation" ? payModal.targetId : null,
          part_order_id: payModal.targetType === "part_order" ? payModal.targetId : null,
          reference_number: transactionRef.trim(),
          amount: Number(amount),
          payment_method: paymentMethod,
          proof_url: proofUrl.trim() || null,
          notes: payNotes.trim() || null,
        }),
      });
      setPayModal(null);
      await loadAll();
      setBanner({
        type: "success",
        text: "Simulated payment proof submitted. Accounting can verify this record in the portal.",
      });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setSubmittingPay(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
            Customer Garage & Account
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mt-1">
            Reservations, Orders & Receipts
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Track vehicle preparation progress, submit simulated payment proofs, and download PDF invoices.
          </p>
        </div>

        {/* Quick Section Jump Pills */}
        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <a href="#profile" onClick={(e) => { e.preventDefault(); openProfileModal(); }} className="px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/10 text-zinc-300 hover:text-white">
            Profile
          </a>
          <a href="#reservations" className="px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/10 text-zinc-300 hover:text-white">
            Reservations ({reservations.length})
          </a>
          <a href="#orders" className="px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/10 text-zinc-300 hover:text-white">
            Orders ({orders.length})
          </a>
          <a href="#invoices" className="px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/10 text-zinc-300 hover:text-white">
            Invoices ({invoices.length})
          </a>
          <a href="#appointments" className="px-3 py-1.5 rounded-lg bg-[#16161A] border border-white/10 text-zinc-300 hover:text-white">
            Appointments ({appointments.length})
          </a>
        </div>
      </div>

      {banner.text && (
        <div
          className={`p-3.5 rounded-lg text-xs border flex items-center justify-between ${
            banner.type === "error"
              ? "bg-[#D71920]/15 border-[#D71920]/50 text-red-200"
              : "bg-emerald-950/60 border-emerald-500/40 text-emerald-200"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner({ type: "", text: "" })} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Customer Profile Overview */}
      {user && (
        <section
          id="profile"
          className="scroll-mt-24 rounded-xl bg-[#141418] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#D71920]/20 border border-[#D71920]/40 flex items-center justify-center text-[#D71920]">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Verified Customer Account
              </div>
              <div className="font-display text-base font-bold text-white">{user.full_name}</div>
              <div className="text-xs text-zinc-400 font-mono">
                {user.email} {user.phone ? `· ${user.phone}` : ""}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div className="px-3.5 py-2 rounded-lg bg-black/40 border border-white/10">
              <div className="font-mono font-bold text-white">{reservations.length}</div>
              <div className="text-[10px] text-zinc-400 uppercase">Units</div>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-black/40 border border-white/10">
              <div className="font-mono font-bold text-white">{orders.length}</div>
              <div className="text-[10px] text-zinc-400 uppercase">Orders</div>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-black/40 border border-white/10">
              <div className="font-mono font-bold text-white">{invoices.length}</div>
              <div className="text-[10px] text-zinc-400 uppercase">Invoices</div>
            </div>
          </div>
        </section>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-zinc-400">
          Loading your garage records...
        </div>
      ) : (
        <>
          <section id="reservations" className="scroll-mt-24 space-y-4">
            <h2 className="font-display text-lg font-bold tracking-tight">
              Vehicle Reservations ({reservations.length})
            </h2>
            {reservations.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#141418] border border-white/10 text-xs text-zinc-400">
                You have no vehicle reservations yet.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-5">
                {reservations.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl bg-[#141418] border border-white/10 p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#D71920] font-semibold">
                          {r.reference_code}
                        </span>
                        <span className="px-2.5 py-0.5 rounded bg-white/5 text-[11px] font-semibold uppercase tracking-wider">
                          {r.status}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold mt-2">{r.vehicle_title}</h3>
                      <div className="text-xs text-zinc-400 font-mono mt-0.5">
                        Unit Price: PHP {Number(r.vehicle_price).toLocaleString()}
                      </div>
                      {r.preferred_date && (
                        <div className="text-xs text-zinc-400 mt-1">
                          Target Date: {r.preferred_date}
                        </div>
                      )}
                      <ProgressTracker stages={r.progress_stages} variant="dark" />
                    </div>

                    <div className="mt-5 pt-3.5 border-t border-white/10 flex flex-wrap gap-2">
                      {!["cancelled", "completed"].includes(r.status) && (
                        <>
                          {(() => {
                        const latestPay = getLatestPayment("reservation", r.id);
                        if (!latestPay) return null;
                        const statusText = String(latestPay.status || "pending").replace("_", " ");
                        return (
                          <div className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/15 border border-amber-400/30 text-[11px] font-semibold text-amber-200 uppercase">
                            Payment Submitted · {statusText}
                          </div>
                        );
                      })()}
                      <button
                          type="button"
                          onClick={() =>
                            openPaymentModal({
                              targetType: "reservation",
                              targetId: r.id,
                              targetLabel: `${r.reference_code} — ${r.vehicle_title}`,
                              defaultAmount: Number(r.vehicle_price),
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-xs font-semibold text-white transition cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" /> Submit Payment Proof
                        </button>
                        </>
                      )}
                      {r.status === "pending" && (
                        <button
                          type="button"
                          onClick={() => cancelReservation(r.id)}
                          className="px-3.5 py-2 rounded-lg border border-white/15 hover:border-white/30 text-xs font-medium text-zinc-300 transition cursor-pointer"
                        >
                          Cancel Request
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section id="orders" className="scroll-mt-24 space-y-4">
            <h2 className="font-display text-lg font-bold tracking-tight">
              Parts & Gear Orders ({orders.length})
            </h2>
            {orders.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#141418] border border-white/10 text-xs text-zinc-400">
                No parts orders placed yet.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-5">
                {orders.map((o) => (
                  <div
                    key={o.id}
                    className="rounded-xl bg-[#141418] border border-white/10 p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#D71920] font-semibold">
                          {o.reference_code}
                        </span>
                        <span className="px-2.5 py-0.5 rounded bg-white/5 text-[11px] font-semibold uppercase tracking-wider">
                          {o.status.replace("_", " ")}
                        </span>
                      </div>
                      <div className="text-base font-mono font-bold mt-2">
                        PHP {Number(o.total_amount).toLocaleString()}
                      </div>
                      <ul className="mt-2.5 space-y-1 text-xs text-zinc-400">
                        {(o.items || []).map((item) => (
                          <li key={item.id}>
                            {item.quantity}x {item.part_name}{" "}
                            <span className="font-mono text-zinc-500">({item.part_sku})</span>
                          </li>
                        ))}
                      </ul>
                      <ProgressTracker stages={o.progress_stages} variant="dark" />
                    </div>

                    {!["cancelled", "completed"].includes(o.status) && (
                      <div className="mt-5 pt-3.5 border-t border-white/10">
                        {(() => {
                        const latestPay = getLatestPayment("part_order", o.id);
                        if (!latestPay) return null;
                        const statusText = String(latestPay.status || "pending").replace("_", " ");
                        return (
                          <div className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/15 border border-amber-400/30 text-[11px] font-semibold text-amber-200 uppercase">
                            Payment Submitted · {statusText}
                          </div>
                        );
                      })()}
                      <button
                          type="button"
                          onClick={() =>
                            openPaymentModal({
                              targetType: "part_order",
                              targetId: o.id,
                              targetLabel: `${o.reference_code} — Parts Order`,
                              defaultAmount: Number(o.total_amount),
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-xs font-semibold text-white transition cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" /> Submit Payment Proof
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <div id="invoices" className="scroll-mt-24 grid lg:grid-cols-2 gap-6">
            <section className="space-y-4">
              <h2 className="font-display text-lg font-bold tracking-tight">
                Official Invoices ({invoices.length})
              </h2>
              {invoices.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#141418] border border-white/10 text-xs text-zinc-400">
                  Official invoices appear here once Accounting verifies your payment.
                </div>
              ) : (
                <div className="space-y-3">
                  {invoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-xl bg-[#141418] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-mono text-xs text-[#D71920] font-semibold">
                          {inv.invoice_number}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          Ref: <span className="font-mono">{inv.reference_code}</span> ·{" "}
                          <span className="font-mono text-white">
                            PHP {Number(inv.total_amount).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedInvoice(inv)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white transition cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-zinc-300" /> View
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadInvoicePdf({ ...inv, customer_email: user?.email })}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-xs font-semibold text-white transition cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <h2 className="font-display text-lg font-bold tracking-tight">
                Submitted Payment Proofs ({payments.length})
              </h2>
              {payments.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#141418] border border-white/10 text-xs text-zinc-400">
                  No payment proofs submitted yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl bg-[#141418] border border-white/10 p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-mono text-xs font-semibold">
                          {p.payment_reference}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          {p.target_reference} ·{" "}
                          <span className="font-mono text-white">
                            PHP {Number(p.amount).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                          p.status === "verified"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : p.status === "rejected"
                            ? "bg-red-500/20 text-red-300"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section id="appointments" className="scroll-mt-24 space-y-4">
            <h2 className="font-display text-lg font-bold tracking-tight">
              Showroom Appointments ({appointments.length})
            </h2>
            {appointments.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#141418] border border-white/10 text-xs text-zinc-400">
                No showroom appointments scheduled.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {appointments.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl bg-[#141418] border border-white/10 p-5 flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="font-mono text-xs text-[#D71920] font-semibold">
                        {a.reference_code}
                      </div>
                      <div className="text-sm font-semibold mt-1">
                        {a.appointment_type.replace("_", " ")} — {a.vehicle_title}
                      </div>
                      <div className="text-xs text-zinc-400 mt-1">
                        {new Date(a.scheduled_at).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className="px-2.5 py-0.5 rounded bg-white/5 text-[11px] font-semibold uppercase">
                        {a.status}
                      </span>
                      {a.status === "pending" && (
                        <button
                          type="button"
                          onClick={() => cancelAppointment(a.id)}
                          className="text-xs text-zinc-400 hover:text-white underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Payment Proof Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="rounded-xl bg-[#16161A] border border-white/15 w-full max-w-md p-6 text-xs text-white">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
              <h3 className="font-display text-sm font-bold">Submit Payment Proof</h3>
              <button type="button" onClick={() => setPayModal(null)} className="cursor-pointer text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mb-3 p-3 rounded-lg bg-black/40 border border-white/10 text-zinc-300 font-medium">
              {payModal.targetLabel}
            </div>
            <div className="mb-4 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Simulated Checkout: No real funds are transferred. Enter a demo reference number to test invoice generation.
              </span>
            </div>
            <form onSubmit={submitPaymentProof} className="space-y-3">
              <div>
                <label className="block font-medium text-zinc-300 mb-1">Amount Paid (PHP) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg bg-[#0F0F12] border border-white/10 px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-zinc-300 mb-1">Payment Channel *</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full rounded-lg bg-[#0F0F12] border border-white/10 px-3 py-2 text-white"
                >
                  <option value="bank_transfer">Bank Transfer (Simulated)</option>
                  <option value="gcash">GCash / Maya (Simulated)</option>
                  <option value="cash_showroom">Cash at Showroom (Simulated)</option>
                  <option value="financing">Bank Financing (Simulated)</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-zinc-300 mb-1">
                  Transaction / Reference Number *
                </label>
                <input
                  required
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g., SIM-BPI-99481230"
                  className="w-full rounded-lg bg-[#0F0F12] border border-white/10 px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-zinc-300 mb-1">
                  Receipt Screenshot URL (optional)
                </label>
                <input
                  type="url"
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg bg-[#0F0F12] border border-white/10 px-3 py-2 text-white"
                />
              </div>
              <button
                type="submit"
                disabled={submittingPay}
                className="w-full mt-2 py-2.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-white font-bold uppercase tracking-wider transition cursor-pointer"
              >
                {submittingPay ? "Submitting Proof..." : "Submit Simulated Payment Proof"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Official Receipt Modal with PDF Download & Simulation Notice */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="rounded-xl bg-white text-zinc-900 w-full max-w-lg p-6 text-xs shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <div>
                <div className="font-display font-bold text-base">CARPESO OFFICIAL INVOICE</div>
                <div className="font-mono text-[#D71920] font-semibold">
                  {selectedInvoice.invoice_number}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-[11px] text-amber-900">
              <strong>Simulated Transaction Record:</strong> Generated for demonstration and order-tracking purposes only; does not represent actual funds received.
            </div>

            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-zinc-500">Customer:</span>
                <span className="font-semibold">{selectedInvoice.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Booking Reference:</span>
                <span className="font-mono">{selectedInvoice.reference_code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Issued Date:</span>
                <span>{new Date(selectedInvoice.issued_at).toLocaleString()}</span>
              </div>
              <div className="border-t border-zinc-200 pt-2 mt-2 space-y-1">
                <div className="flex justify-between">
                  <span>Vatable Subtotal:</span>
                  <span className="font-mono">
                    PHP {Number(selectedInvoice.subtotal).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>12% VAT:</span>
                  <span className="font-mono">
                    PHP {Number(selectedInvoice.tax_amount).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold pt-2 border-t border-zinc-200">
                  <span>Total Paid (Simulated):</span>
                  <span className="text-[#D71920] font-mono">
                    PHP {Number(selectedInvoice.total_amount).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="px-4 py-2 rounded-lg border border-zinc-300 text-zinc-700 font-semibold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadInvoicePdf({ ...selectedInvoice, customer_email: user?.email })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-white font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Download PDF Invoice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
