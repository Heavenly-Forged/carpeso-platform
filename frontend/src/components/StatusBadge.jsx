import { humanize } from "../utils/format";

const TONES = {
  green: { dark: "bg-emerald-500/15 text-emerald-300", light: "bg-emerald-100 text-emerald-800" },
  amber: { dark: "bg-amber-500/15 text-amber-300", light: "bg-amber-100 text-amber-800" },
  red: { dark: "bg-red-500/15 text-red-300", light: "bg-red-100 text-red-800" },
  blue: { dark: "bg-sky-500/15 text-sky-300", light: "bg-sky-100 text-sky-800" },
  gray: { dark: "bg-white/10 text-zinc-300", light: "bg-zinc-100 text-zinc-600" },
};

const STATUS_TONES = {
  pending: "amber",
  confirmed: "blue",
  preparing: "blue",
  ready: "green",
  completed: "green",
  verified: "green",
  approved: "green",
  active: "green",
  available: "green",
  reserved: "amber",
  partially_paid: "blue",
  maintenance: "amber",
  on_leave: "amber",
  rejected: "red",
  no_show: "red",
  terminated: "red",
};

const PAYMENT_LABELS = {
  unpaid: "Not paid",
  pending: "Payment under review",
  rejected: "Payment rejected",
  verified: "Paid",
  partially_paid: "Balance due",
};

export function StatusBadge({ status, payment = false, variant = "dark" }) {
  const tone = TONES[STATUS_TONES[status] || "gray"][variant];
  return (
    <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${tone}`}>
      {payment ? PAYMENT_LABELS[status] || humanize(status) : humanize(status)}
    </span>
  );
}
