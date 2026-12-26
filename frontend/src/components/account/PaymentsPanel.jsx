import { useState } from "react";
import { Download, Pencil, Receipt } from "lucide-react";
import { PAYMENT_FOR, PAYMENT_METHODS, formatDate, formatDateTime, peso } from "../../utils/format";
import { downloadInvoicePdf } from "../../utils/invoicePdf";
import { Modal } from "../Modal";
import { ProofPreview } from "../ProofPreview";
import { StatusBadge } from "../StatusBadge";

const BUTTON =
  "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 hover:border-white/35 text-xs font-semibold transition cursor-pointer";
const PANEL = "rounded-xl bg-[#141418] border border-white/10 p-4";
const EMPTY = "p-6 rounded-xl bg-[#141418] border border-white/10 text-xs text-zinc-400";

export function PaymentsPanel({ payments, invoices, onEdit }) {
  const [viewing, setViewing] = useState(null);
  const [invoice, setInvoice] = useState(null);

  return (
    <div className="grid lg:grid-cols-2 gap-6 items-start">
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Payment proofs</h2>
        {payments.length === 0 && <div className={EMPTY}>Proofs you submit will be listed here.</div>}
        {payments.map((p) => (
          <div key={p.id} className={PANEL}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold">{p.target_label}</div>
                <div className="font-mono text-[11px] text-zinc-500 mt-0.5">{p.target_code}</div>
              </div>
              <StatusBadge status={p.status} />
            </div>
            <div className="font-mono text-base font-bold mt-2">
              {peso(p.amount)}{" "}
              <span className="font-sans text-xs font-medium text-zinc-400">{PAYMENT_FOR[p.payment_for]}</span>
            </div>
            <div className="text-xs text-zinc-400 mt-0.5 break-words">
              {PAYMENT_METHODS[p.payment_method]} · Ref {p.reference_number} · Sent {formatDateTime(p.created_at)}
            </div>
            {p.review_notes && (
              <p className={`text-xs mt-2 ${p.status === "rejected" ? "text-red-300" : "text-zinc-300"}`}>
                Accounting: {p.review_notes}
              </p>
            )}
            <div className="flex flex-wrap gap-2 mt-3">
              {(p.proof_file || p.proof_url) && (
                <button type="button" onClick={() => setViewing(p)} className={BUTTON}>
                  <Receipt className="w-3.5 h-3.5" /> View receipt
                </button>
              )}
              {p.status === "pending" && !["cancelled", "rejected"].includes(p.target_status) && (
                <button type="button" onClick={() => onEdit(p)} className={BUTTON}>
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
              )}
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Invoices</h2>
        {invoices.length === 0 && (
          <div className={EMPTY}>An invoice appears here once Accounting verifies your payment.</div>
        )}
        {invoices.map((inv) => (
          <div key={inv.id} className={`${PANEL} flex flex-wrap items-center justify-between gap-3`}>
            <div>
              <div className="font-mono text-xs font-semibold">{inv.invoice_number}</div>
              <div className="font-mono text-base font-bold mt-1">{peso(inv.total_amount)}</div>
              <div className="text-xs text-zinc-400 mt-0.5">{inv.target_code} · {formatDate(inv.issued_at)}</div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setInvoice(inv)} className={BUTTON}>View</button>
              <button type="button" onClick={() => downloadInvoicePdf(inv)} className={BUTTON}>
                <Download className="w-3.5 h-3.5" /> PDF
              </button>
            </div>
          </div>
        ))}
      </section>

      {viewing && (
        <Modal title="Payment receipt" subtitle={`Ref ${viewing.reference_number}`} size="lg" onClose={() => setViewing(null)}>
          <ProofPreview payment={viewing} />
        </Modal>
      )}
      {invoice && (
        <Modal
          title="CARPESO invoice"
          subtitle={invoice.invoice_number}
          variant="light"
          size="lg"
          onClose={() => setInvoice(null)}
          footer={
            <button type="button" onClick={() => downloadInvoicePdf(invoice)} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-white font-semibold cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Download PDF
            </button>
          }
        >
          <div className="p-3 mb-4 rounded-lg bg-amber-50 border border-amber-300 text-[11px] text-amber-900">
            <strong>Simulated Transaction Record:</strong> Generated for demonstration and order-tracking purposes
            only; does not represent actual funds received.
          </div>
          <dl className="space-y-2">
            {[
              ["Customer", invoice.customer_name],
              ["Booking / order", invoice.target_code],
              ["Issued", formatDateTime(invoice.issued_at)],
              ["Vatable subtotal", peso(invoice.subtotal)],
              ["12% VAT", peso(invoice.tax_amount)],
              ["Total paid", peso(invoice.total_amount)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 last:pt-2 last:border-t last:text-sm last:font-bold border-zinc-200">
                <dt className="text-zinc-500">{label}</dt>
                <dd className="font-medium text-right">{value}</dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}
    </div>
  );
}
