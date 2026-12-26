import { useEffect, useState } from "react";
import { CheckCircle, Download, FileSpreadsheet, Plus, X, XCircle } from "lucide-react";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { ReportModal } from "../components/ReportModal";
import { downloadInvoicePdf } from "../utils/invoicePdf";

export function AccountingManagePage() {
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState("payments");
  const [summary, setSummary] = useState(null);
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [banner, setBanner] = useState({ type: "", text: "" });
  const [reportOpen, setReportOpen] = useState(false);

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [entryType, setEntryType] = useState("expense");
  const [category, setCategory] = useState("operating_expense");
  const [referenceCode, setReferenceCode] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");

  async function loadAll() {
    try {
      const [sumData, payData, invData, ledData] = await Promise.all([
        hasPermission("ledger:view") ? apiRequest("/accounting/manage/summary").catch(() => null) : Promise.resolve(null),
        hasPermission("payments:verify") ? apiRequest("/accounting/manage/payments").catch(() => []) : Promise.resolve([]),
        hasPermission("invoices:manage") ? apiRequest("/accounting/manage/invoices").catch(() => []) : Promise.resolve([]),
        hasPermission("ledger:view") ? apiRequest("/accounting/manage/ledger").catch(() => []) : Promise.resolve([]),
      ]);
      setSummary(sumData);
      setPayments(payData);
      setInvoices(invData);
      setLedger(ledData);
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, [hasPermission]);

  async function handleVerifyPayment(id, status) {
    let rejection_reason = null;
    if (status === "rejected") {
      const reason = window.prompt("Optional rejection reason for the customer (e.g., mismatched reference or unclear receipt):");
      if (reason === null) return;
      rejection_reason = reason.trim() || null;
    }
    try {
      await apiRequest(`/accounting/manage/payments/${id}/verify`, {
        method: "PATCH",
        body: JSON.stringify({ status, ...(rejection_reason ? { rejection_reason, review_notes: rejection_reason } : {}) }),
      });
      setBanner({
        type: "success",
        text:
          status === "verified"
            ? "Simulated payment verified! Official invoice & ledger entry generated."
            : "Payment proof marked as rejected.",
      });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleCreateLedgerEntry(e) {
    e.preventDefault();
    try {
      await apiRequest("/accounting/manage/ledger", {
        method: "POST",
        body: JSON.stringify({
          entry_type: entryType,
          category,
          reference_code: referenceCode.trim() || null,
          description: description.trim(),
          amount: Number(amount),
        }),
      });
      setShowExpenseModal(false);
      setDescription("");
      setAmount("");
      setReferenceCode("");
      setBanner({ type: "success", text: "Ledger entry posted." });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  const canReportCurrentTab =
    (tab === "payments" && hasPermission("payments:verify")) ||
    (tab === "invoices" && hasPermission("invoices:manage")) ||
    (tab === "ledger" && hasPermission("ledger:view"));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Accounting, Invoices & Financial Ledger
          </h2>
          <p className="text-xs text-zinc-500">
            Verify simulated customer payment proofs, download VAT invoices, and track ledger cashflow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canReportCurrentTab && (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#D71920]" />
              Generate Financial Report
            </button>
          )}
          {hasPermission("ledger:view") && (
            <button
              type="button"
              onClick={() => setShowExpenseModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-white text-xs font-semibold transition cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Record Ledger Entry
            </button>
          )}
        </div>
      </div>

      {summary && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-zinc-200 p-4">
            <div className="text-[11px] font-semibold uppercase text-zinc-500">Verified Income</div>
            <div className="text-xl font-mono font-bold text-emerald-700 mt-1">
              PHP {Number(summary.total_income).toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-zinc-200 p-4">
            <div className="text-[11px] font-semibold uppercase text-zinc-500">Recorded Expenses</div>
            <div className="text-xl font-mono font-bold text-[#D71920] mt-1">
              PHP {Number(summary.total_expense).toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-zinc-200 p-4">
            <div className="text-[11px] font-semibold uppercase text-zinc-500">Net Cashflow Balance</div>
            <div className="text-xl font-mono font-bold text-zinc-900 mt-1">
              PHP {Number(summary.net_balance).toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-zinc-200 p-4">
            <div className="text-[11px] font-semibold uppercase text-zinc-500">Pending Payment Proofs</div>
            <div className="text-xl font-mono font-bold text-amber-600 mt-1">
              {summary.pending_payments_count} awaiting review
            </div>
          </div>
        </div>
      )}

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
        {hasPermission("payments:verify") && (
          <button
            type="button"
            onClick={() => setTab("payments")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              tab === "payments"
                ? "bg-zinc-900 text-white border-zinc-900"
                : "bg-white text-zinc-700 border-zinc-200"
            }`}
          >
            Payment Verification ({payments.length})
          </button>
        )}
        {hasPermission("invoices:manage") && (
          <button
            type="button"
            onClick={() => setTab("invoices")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              tab === "invoices"
                ? "bg-zinc-900 text-white border-zinc-900"
                : "bg-white text-zinc-700 border-zinc-200"
            }`}
          >
            Official Invoices ({invoices.length})
          </button>
        )}
        {hasPermission("ledger:view") && (
          <button
            type="button"
            onClick={() => setTab("ledger")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              tab === "ledger"
                ? "bg-zinc-900 text-white border-zinc-900"
                : "bg-white text-zinc-700 border-zinc-200"
            }`}
          >
            General Ledger ({ledger.length})
          </button>
        )}
      </div>

      {tab === "payments" && (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Pay Ref</th>
                <th className="py-3 px-4">Customer & Target</th>
                <th className="py-3 px-4">Channel & Txn #</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#D71920]">{p.payment_reference}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold">{p.customer_name}</div>
                    <div className="text-[11px] font-mono text-zinc-500">
                      {p.target_type} · {p.target_reference}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="uppercase font-semibold">{p.payment_method.replace("_", " ")}</div>
                    <div className="text-[11px] font-mono text-zinc-500">{p.transaction_reference}</div>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold">PHP {Number(p.amount).toLocaleString()}</td>
                  <td className="py-3 px-4 uppercase font-semibold text-[11px]">{p.status}</td>
                  <td className="py-3 px-4 text-right">
                    {p.status === "pending" && (
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleVerifyPayment(p.id, "verified")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Verify & Invoice
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerifyPayment(p.id, "rejected")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#D71920] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "invoices" && hasPermission("invoices:manage") && (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Booking Ref</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Vatable Subtotal</th>
                <th className="py-3 px-4">12% VAT</th>
                <th className="py-3 px-4">Total Amount</th>
                <th className="py-3 px-4 text-right">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#D71920]">{inv.invoice_number}</td>
                  <td className="py-3 px-4 font-mono">{inv.reference_code}</td>
                  <td className="py-3 px-4 font-semibold">{inv.customer_name}</td>
                  <td className="py-3 px-4 font-mono">PHP {Number(inv.subtotal).toLocaleString()}</td>
                  <td className="py-3 px-4 font-mono">PHP {Number(inv.tax_amount).toLocaleString()}</td>
                  <td className="py-3 px-4 font-mono font-bold">PHP {Number(inv.total_amount).toLocaleString()}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => downloadInvoicePdf(inv)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-[#D71920] text-white text-[11px] font-semibold transition cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "ledger" && (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {ledger.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4 text-zinc-500">{new Date(l.created_at).toLocaleDateString()}</td>
                  <td className="py-3 px-4 uppercase font-bold text-[11px]">
                    <span className={l.entry_type === "income" ? "text-emerald-700" : "text-[#D71920]"}>
                      {l.entry_type}
                    </span>
                  </td>
                  <td className="py-3 px-4">{l.category}</td>
                  <td className="py-3 px-4 font-mono">{l.reference_code || "—"}</td>
                  <td className="py-3 px-4">{l.description}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold">
                    {l.entry_type === "income" ? "+" : "-"} PHP {Number(l.amount).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showExpenseModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-md border border-zinc-200 p-6 text-xs shadow-2xl">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-zinc-200">
              <h3 className="font-display text-sm font-bold">Post Financial Ledger Entry</h3>
              <button type="button" onClick={() => setShowExpenseModal(false)} className="cursor-pointer text-zinc-400 hover:text-zinc-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateLedgerEntry} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-zinc-600 mb-1">Entry Type</label>
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 bg-white"
                  >
                    <option value="expense">Expense (-)</option>
                    <option value="income">Manual Income (+)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-zinc-600 mb-1">Category</label>
                  <input
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Amount (PHP) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Reference Code (optional)</label>
                <input
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Description *</label>
                <input
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Parts supplier restock shipment"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white font-bold uppercase tracking-wider cursor-pointer"
              >
                Post to General Ledger
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === "ledger" && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="General Financial Ledger & Cashflow Report"
          subtitle="Confidential income, operating expense, and net cashflow statement."
          requiredPermission="ledger:view"
          rows={ledger}
          filePrefix="carpeso-financial-ledger"
          dateAccessor={(l) => l.created_at}
          statusAccessor={(l) => l.entry_type}
          statusOptions={["income", "expense"]}
          buildSummary={(items) => {
            const inc = items
              .filter((i) => i.entry_type === "income")
              .reduce((s, i) => s + Number(i.amount || 0), 0);
            const exp = items
              .filter((i) => i.entry_type === "expense")
              .reduce((s, i) => s + Number(i.amount || 0), 0);
            return [
              { label: "Total Entries", value: String(items.length) },
              { label: "Period Income", value: `PHP ${inc.toLocaleString()}` },
              { label: "Period Expenses", value: `PHP ${exp.toLocaleString()}` },
              { label: "Net Cashflow", value: `PHP ${(inc - exp).toLocaleString()}` },
            ];
          }}
          columns={[
            { label: "Date", value: (l) => new Date(l.created_at).toLocaleDateString() },
            { label: "Type", value: (l) => l.entry_type.toUpperCase() },
            { label: "Category", value: (l) => l.category },
            { label: "Reference", value: (l) => l.reference_code || "—" },
            { label: "Description", value: (l) => l.description },
            {
              label: "Amount (PHP)",
              value: (l) => `${l.entry_type === "income" ? "+" : "-"}${Number(l.amount).toLocaleString()}`,
              csvValue: (l) => (l.entry_type === "income" ? l.amount : `-${l.amount}`),
            },
          ]}
        />
      )}

      {tab === "invoices" && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Official VAT Invoices Register"
          subtitle="Issued tax invoices with vatable subtotal and 12% VAT breakdown (Simulated Records)."
          requiredPermission="invoices:manage"
          rows={invoices}
          filePrefix="carpeso-vat-invoices"
          dateAccessor={(inv) => inv.issued_at}
          buildSummary={(items) => {
            const sub = items.reduce((s, i) => s + Number(i.subtotal || 0), 0);
            const vat = items.reduce((s, i) => s + Number(i.tax_amount || 0), 0);
            const tot = items.reduce((s, i) => s + Number(i.total_amount || 0), 0);
            return [
              { label: "Invoices Issued", value: String(items.length) },
              { label: "Vatable Sales", value: `PHP ${sub.toLocaleString()}` },
              { label: "12% VAT Total", value: `PHP ${vat.toLocaleString()}` },
              { label: "Gross Invoiced", value: `PHP ${tot.toLocaleString()}` },
            ];
          }}
          columns={[
            { label: "Invoice #", value: (i) => i.invoice_number },
            { label: "Reference", value: (i) => i.reference_code },
            { label: "Customer", value: (i) => i.customer_name },
            { label: "Subtotal (PHP)", value: (i) => Number(i.subtotal).toLocaleString(), csvValue: (i) => i.subtotal },
            { label: "12% VAT (PHP)", value: (i) => Number(i.tax_amount).toLocaleString(), csvValue: (i) => i.tax_amount },
            { label: "Total (PHP)", value: (i) => Number(i.total_amount).toLocaleString(), csvValue: (i) => i.total_amount },
          ]}
        />
      )}

      {tab === "payments" && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Customer Payment Verification Report"
          subtitle="Audit of submitted customer payment proofs and verification outcomes."
          requiredPermission="payments:verify"
          rows={payments}
          filePrefix="carpeso-payment-proofs"
          dateAccessor={(p) => p.created_at}
          statusAccessor={(p) => p.status}
          statusOptions={["pending", "verified", "rejected"]}
          columns={[
            { label: "Payment Ref", value: (p) => p.payment_reference },
            { label: "Customer", value: (p) => p.customer_name },
            { label: "Target Ref", value: (p) => p.target_reference },
            { label: "Channel", value: (p) => p.payment_method.replace("_", " ").toUpperCase() },
            { label: "Txn Ref", value: (p) => p.transaction_reference },
            { label: "Amount (PHP)", value: (p) => Number(p.amount).toLocaleString(), csvValue: (p) => p.amount },
            { label: "Status", value: (p) => p.status.toUpperCase() },
          ]}
        />
      )}
    </div>
  );
}
