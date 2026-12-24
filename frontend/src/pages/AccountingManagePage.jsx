import { useEffect, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { apiRequest } from "../services/api";

export function AccountingManagePage() {
  const [tab, setTab] = useState("payments");
  const [summary, setSummary] = useState(null);
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [banner, setBanner] = useState({ type: "", text: "" });

  // New Ledger Entry modal
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [entryType, setEntryType] = useState("expense");
  const [category, setCategory] = useState("operations");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [refCode, setRefCode] = useState("");

  async function loadAll() {
    try {
      const [sumData, payData, invData, ldgData] = await Promise.all([
        apiRequest("/accounting/manage/summary").catch(() => null),
        apiRequest("/accounting/manage/payments").catch(() => []),
        apiRequest("/accounting/manage/invoices").catch(() => []),
        apiRequest("/accounting/manage/ledger").catch(() => []),
      ]);
      setSummary(sumData);
      setPayments(payData);
      setInvoices(invData);
      setLedger(ldgData);
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleReviewPayment(id, status) {
    try {
      await apiRequest(`/accounting/manage/payments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          review_notes:
            status === "verified"
              ? "Verified and official VAT receipt issued."
              : "Reference number could not be matched.",
        }),
      });
      setBanner({
        type: "success",
        text:
          status === "verified"
            ? "Payment verified, official invoice issued, and progress stage updated."
            : "Payment submission rejected.",
      });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleCreateLedger(e) {
    e.preventDefault();
    try {
      await apiRequest("/accounting/manage/ledger", {
        method: "POST",
        body: JSON.stringify({
          entry_type: entryType,
          category,
          description,
          amount: Number(amount),
          reference_code: refCode || null,
        }),
      });
      setShowLedgerModal(false);
      setDescription("");
      setAmount("");
      setRefCode("");
      setBanner({ type: "success", text: "Ledger entry posted." });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tight">
            Accounting, Payment Verification & Ledger
          </h2>
          <p className="text-xs text-[#858585]">
            Verify customer transfers, issue official VAT receipts, and track company cashflow.
          </p>
        </div>

        <button
          onClick={() => setShowLedgerModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#D71920] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Record Ledger Entry
        </button>
      </div>

      {summary && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-black/10 p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#858585]">Total Income</div>
            <div className="text-xl font-black text-emerald-700 mt-1">
              PHP {Number(summary.total_income).toLocaleString()}
            </div>
          </div>
          <div className="bg-white border border-black/10 p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#858585]">Total Expenses</div>
            <div className="text-xl font-black text-[#D71920] mt-1">
              PHP {Number(summary.total_expenses).toLocaleString()}
            </div>
          </div>
          <div className="bg-white border border-black/10 p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#858585]">Net Balance</div>
            <div className="text-xl font-black text-[#111111] mt-1">
              PHP {Number(summary.net_balance).toLocaleString()}
            </div>
          </div>
          <div className="bg-white border border-black/10 p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#858585]">
              Pending Verification
            </div>
            <div className="text-xl font-black text-amber-600 mt-1">
              {summary.pending_payments_count} proofs ({summary.invoices_issued_count} invoices)
            </div>
          </div>
        </div>
      )}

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

      <div className="flex gap-2">
        {[
          { key: "payments", label: `Payment Proofs (${payments.length})` },
          { key: "invoices", label: `Official Invoices (${invoices.length})` },
          { key: "ledger", label: `Financial Ledger (${ledger.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
              tab === t.key
                ? "bg-[#111111] text-white border-[#111111]"
                : "bg-white text-[#111111] border-black/15"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "payments" && (
        <div className="bg-white border border-black/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                <th className="py-3 px-4">Reference #</th>
                <th className="py-3 px-4">Target</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Amount / Method</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#858585]">
                    No payment proofs submitted yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-mono font-bold">
                      {p.reference_number}
                      {p.proof_url && (
                        <div>
                          <a
                            href={p.proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-[#D71920] underline"
                          >
                            View Receipt
                          </a>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#D71920] font-bold">{p.target_code}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold">{p.customer_name}</div>
                      <div className="text-[11px] text-[#858585]">{p.customer_email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold">PHP {Number(p.amount).toLocaleString()}</div>
                      <div className="text-[11px] uppercase text-[#858585]">
                        {p.payment_method.replace("_", " ")}
                      </div>
                    </td>
                    <td className="py-3 px-4 uppercase font-bold text-[11px]">{p.status}</td>
                    <td className="py-3 px-4 text-right">
                      {p.status === "pending" ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => handleReviewPayment(p.id, "verified")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 text-white text-[11px] font-bold uppercase cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Verify
                          </button>
                          <button
                            onClick={() => handleReviewPayment(p.id, "rejected")}
                            className="px-2.5 py-1 bg-[#D71920] text-white text-[11px] font-bold uppercase cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#858585]">
                          By {p.verifier_name || "Staff"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "invoices" && (
        <div className="bg-white border border-black/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Target</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Subtotal</th>
                <th className="py-3 px-4">12% VAT</th>
                <th className="py-3 px-4">Total</th>
                <th className="py-3 px-4">Issued</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#858585]">
                    No invoices generated yet.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                      {inv.invoice_number}
                    </td>
                    <td className="py-3 px-4 font-mono">{inv.target_code}</td>
                    <td className="py-3 px-4 font-semibold">{inv.customer_name}</td>
                    <td className="py-3 px-4">PHP {Number(inv.subtotal).toLocaleString()}</td>
                    <td className="py-3 px-4">PHP {Number(inv.tax_amount).toLocaleString()}</td>
                    <td className="py-3 px-4 font-bold">
                      PHP {Number(inv.total_amount).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-[#858585]">
                      {new Date(inv.issued_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "ledger" && (
        <div className="bg-white border border-black/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                <th className="py-3 px-4">Entry Code</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#858585]">
                    No ledger entries recorded yet.
                  </td>
                </tr>
              ) : (
                ledger.map((e) => (
                  <tr key={e.id}>
                    <td className="py-3 px-4 font-mono font-bold">{e.entry_code}</td>
                    <td className="py-3 px-4 uppercase font-bold text-[11px]">
                      <span
                        className={
                          e.entry_type === "income" ? "text-emerald-700" : "text-[#D71920]"
                        }
                      >
                        {e.entry_type}
                      </span>
                    </td>
                    <td className="py-3 px-4 uppercase text-[11px]">{e.category}</td>
                    <td className="py-3 px-4">{e.description}</td>
                    <td className="py-3 px-4 font-mono font-bold">
                      {e.entry_type === "income" ? "+" : "-"}PHP{" "}
                      {Number(e.amount).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-[#858585]">
                      {new Date(e.recorded_at).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Manual Ledger Entry Modal */}
      {showLedgerModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md border border-black/15 p-6 text-xs">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-black/10">
              <h3 className="text-sm font-black uppercase">Post Financial Ledger Entry</h3>
              <button onClick={() => setShowLedgerModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateLedger} className="space-y-3">
              <div>
                <label className="block font-bold uppercase mb-1">Entry Type</label>
                <select
                  value={entryType}
                  onChange={(e) => setEntryType(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2 bg-white"
                >
                  <option value="expense">Expense (Outflow)</option>
                  <option value="income">Income (Inflow)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2 bg-white"
                >
                  <option value="inventory_restock">Inventory Restock</option>
                  <option value="operations">Showroom & Facility Operations</option>
                  <option value="payroll">Employee Payroll</option>
                  <option value="vehicle_sale">Vehicle Full Payment</option>
                  <option value="parts_sale">Walk-In Parts Sale</option>
                </select>
              </div>
              <div>
                <label className="block font-bold uppercase mb-1">Amount (PHP) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold uppercase mb-1">Description *</label>
                <input
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Brembo shipment restock invoice #442"
                  className="w-full border border-black/20 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold uppercase mb-1">Reference Code (Optional)</label>
                <input
                  value={refCode}
                  onChange={(e) => setRefCode(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#D71920] text-white font-bold uppercase tracking-wider cursor-pointer"
              >
                Record Entry
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
