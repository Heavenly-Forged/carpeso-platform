import { useState } from "react";
import { Link } from "react-router-dom";
import { Car, ChevronDown, CreditCard, Package, Pencil } from "lucide-react";
import { PAYMENT_METHODS, formatDate, formatDateTime, humanize, peso } from "../../utils/format";
import { ProgressTracker } from "../ProgressTracker";
import { StatusBadge } from "../StatusBadge";

const PAY_LABELS = {
  reservation_fee: (amount) => `Pay ${amount} reservation fee`,
  balance: (amount) => `Pay ${amount} balance`,
};
const PRIMARY =
  "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-xs font-semibold text-white transition cursor-pointer";
const SECONDARY =
  "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-white/15 hover:border-white/35 text-xs font-semibold text-zinc-200 transition cursor-pointer";

function Photo({ src, alt, icon: Icon, className }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={`bg-black overflow-hidden flex items-center justify-center shrink-0 ${className}`}>
      {src && !broken ? (
        <img src={src} alt={alt} loading="lazy" onError={() => setBroken(true)} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
      ) : (
        <Icon className="w-7 h-7 text-zinc-600" />
      )}
    </div>
  );
}

function Fact({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-zinc-500">{label}</dt>
      <dd className="text-xs font-medium text-zinc-200 mt-0.5 break-words">{children}</dd>
    </div>
  );
}

function Progress({ stages }) {
  const [open, setOpen] = useState(false);
  if (!stages?.length) return null;
  const done = stages.filter((s) => s.status === "completed").length;
  const next = stages.find((s) => s.status !== "completed");
  return (
    <div className="border-t border-white/10 px-5 py-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="w-full flex items-center justify-between gap-3 text-left text-xs cursor-pointer">
        <span className="min-w-0">
          <span className="font-semibold">Progress: {done} of {stages.length} steps</span>
          {next && <span className="block text-zinc-400 mt-0.5 truncate">Next: {next.stage_label}</span>}
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-zinc-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <ProgressTracker stages={stages} variant="dark" />}
    </div>
  );
}

function Actions({ record, payment, canPay, onPay, onEditPayment, onCancel, cancelLabel }) {
  // Anything already paid has to be refunded by staff, so customers cannot cancel on their own
  const paid = record.payment_status === "verified" || Number(record.amount_paid) > 0;
  const canCancel = !paid && ["pending", "confirmed"].includes(record.status);
  if (!canPay && !canCancel) return null;
  return (
    <div className="border-t border-white/10 px-5 py-4 space-y-3">
      {canPay && record.payment_status === "rejected" && (
        <p className="text-xs text-red-300">
          Your payment proof was rejected{payment?.review_notes ? `: ${payment.review_notes}` : ""}. Please
          submit a corrected one.
        </p>
      )}
      {canPay && record.payment_status === "pending" && (
        <p className="text-xs text-amber-200">
          Accounting is checking your payment proof. You can still correct it until it is verified.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {canPay &&
          (record.payment_status === "pending" ? (
            <button type="button" onClick={onEditPayment} className={SECONDARY}>
              <Pencil className="w-3.5 h-3.5" /> Edit payment proof
            </button>
          ) : (
            <button type="button" onClick={onPay} className={PRIMARY}>
              <CreditCard className="w-3.5 h-3.5" />
              {record.payment_status === "rejected" ? "Resubmit payment proof" : PAY_LABELS[record.payment_for]?.(peso(record.amount_due)) || `Pay ${peso(record.amount_due)}`}
            </button>
          ))}
        {canCancel && (
          <button type="button" onClick={onCancel} className={SECONDARY}>
            {cancelLabel}
          </button>
        )}
      </div>
    </div>
  );
}

const CARD = "rounded-xl bg-[#141418] border border-white/10 overflow-hidden flex flex-col";

export function ReservationCard({ reservation: r, ...actions }) {
  const specs = r.vehicle_specs || {};
  const closed = ["cancelled", "rejected"].includes(r.status);
  return (
    <article className={CARD}>
      <Link to={`/vehicles/${r.vehicle_id}`} className="group flex flex-col sm:flex-row" aria-label={`View ${r.vehicle_label}`}>
        <Photo src={r.vehicle_image} alt={r.vehicle_label} icon={Car} className="aspect-[16/9] sm:aspect-auto sm:w-44 sm:min-h-40" />
        <div className="p-5 min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge status={r.status} />
            {!closed && <StatusBadge payment status={r.payment_status} />}
          </div>
          <h3 className="font-display text-lg font-bold mt-2 group-hover:text-[#ff4b52] transition">{r.vehicle_label}</h3>
          <div className="font-mono text-sm font-bold mt-0.5">{peso(r.vehicle_price)}</div>
          <div className="text-xs text-zinc-400 mt-1.5">
            {[
              humanize(r.vehicle_category),
              r.vehicle_condition === "brand_new" ? "Brand New" : "Second-Hand",
              specs.transmission,
              specs.color,
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
          <div className="text-xs font-semibold text-[#ff4b52] mt-2">View vehicle details →</div>
        </div>
      </Link>
      <dl className="grid grid-cols-2 gap-3 border-t border-white/10 px-5 py-3.5">
        <Fact label="Reservation no."><span className="font-mono">{r.reference_code}</span></Fact>
        <Fact label="Reserved on">{formatDate(r.created_at)}</Fact>
        <Fact label="Payment method">{PAYMENT_METHODS[r.preferred_payment_method] || humanize(r.preferred_payment_method)}</Fact>
        <Fact label="Paid so far">{peso(r.amount_paid)}</Fact>
        <Fact label="Remaining balance">{closed ? "None" : peso(r.balance)}</Fact>
        <Fact label="Sales advisor">{r.assignee_name || "To be assigned"}</Fact>
        {r.sales_notes && <div className="col-span-2"><Fact label="Note from Sales">{r.sales_notes}</Fact></div>}
      </dl>
      {!closed && <Progress stages={r.progress_stages} />}
      <Actions record={r} canPay={!closed && r.payment_status !== "verified"} cancelLabel="Cancel reservation" {...actions} />
    </article>
  );
}

export function OrderCard({ order: o, ...actions }) {
  const closed = o.status === "cancelled";
  return (
    <article className={CARD}>
      <div className="px-5 pt-5 pb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-mono text-xs text-zinc-400">{o.order_number}</div>
          <div className="font-mono text-lg font-bold mt-0.5">{peso(o.total_amount)}</div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge status={o.status} />
          {!closed && <StatusBadge payment status={o.payment_status} />}
        </div>
      </div>
      <ul className="px-3">
        {o.items.map((item) => {
          const row = (
            <>
              <Photo src={item.image_url} alt={item.part_name} icon={Package} className="w-14 h-14 rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold leading-snug group-hover:text-[#ff4b52] transition">{item.part_name}</div>
                <div className="text-xs text-zinc-400 mt-0.5">{item.quantity} × {peso(item.unit_price)}</div>
              </div>
              <div className="font-mono text-xs font-semibold whitespace-nowrap">{peso(item.subtotal)}</div>
            </>
          );
          const rowClass = "group flex items-center gap-3 p-2 rounded-lg";
          return (
            <li key={item.id}>
              {item.part_id ? (
                <Link to={`/parts/${item.part_id}`} className={`${rowClass} hover:bg-white/5 transition`}>{row}</Link>
              ) : (
                <div className={rowClass}>{row}</div>
              )}
            </li>
          );
        })}
      </ul>
      <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-white/10 px-5 py-3.5">
        <Fact label="Ordered on">{formatDate(o.created_at)}</Fact>
        <Fact label="Payment method">{PAYMENT_METHODS[o.payment_method] || humanize(o.payment_method)}</Fact>
        <div className="col-span-2">
          <Fact label={o.shipping_address ? "Deliver to" : "Fulfilment"}>{o.shipping_address || "Showroom pickup"}</Fact>
        </div>
        {o.staff_notes && <div className="col-span-2"><Fact label="Note from CARPESO">{o.staff_notes}</Fact></div>}
      </dl>
      {!closed && <Progress stages={o.progress_stages} />}
      <Actions record={o} canPay={!closed && o.payment_status !== "verified"} cancelLabel="Cancel order" {...actions} />
    </article>
  );
}

export function AppointmentCard({ appointment: a, onCancel }) {
  return (
    <article className={`${CARD} sm:flex-row`}>
      <Link to={`/vehicles/${a.vehicle_id}`} className="group sm:w-36" aria-label={`View ${a.vehicle_label}`}>
        <Photo src={a.vehicle_image} alt={a.vehicle_label} icon={Car} className="aspect-[16/9] sm:aspect-auto sm:h-full sm:min-h-32" />
      </Link>
      <div className="p-5 flex-1 min-w-0">
        <StatusBadge status={a.status} />
        <Link to={`/vehicles/${a.vehicle_id}`} className="block font-display text-base font-bold mt-2 hover:text-[#ff4b52] transition">
          {a.vehicle_label}
        </Link>
        <div className="text-xs text-zinc-300 mt-1">{humanize(a.appointment_type)} · {formatDateTime(a.scheduled_at)}</div>
        <div className="font-mono text-[11px] text-zinc-500 mt-1">{a.reference_code}</div>
        {a.sales_notes && <p className="text-xs text-zinc-400 mt-2">{a.sales_notes}</p>}
        {["pending", "confirmed"].includes(a.status) && (
          <button type="button" onClick={onCancel} className={`${SECONDARY} mt-3`}>Cancel appointment</button>
        )}
      </div>
    </article>
  );
}
