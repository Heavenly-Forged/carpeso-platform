export function peso(value) {
  return `PHP ${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

/** "bank_transfer" -> "Bank Transfer" */
export function humanize(value) {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** YYYY-MM-DD in the user's own timezone; toISOString() gives yesterday during PH mornings. */
export function localDateString(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const PAYMENT_FOR = { reservation_fee: "Reservation fee", balance: "Balance", full: "Full payment" };

export const PAYMENT_METHODS = {
  bank_transfer: "Bank Transfer",
  gcash: "GCash",
  cash: "Cash at Showroom",
  financing: "Bank / In-House Financing",
};
