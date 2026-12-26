import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { CalendarCheck, Car, Package, Receipt, User } from "lucide-react";
import { apiRequest } from "../services/api";
import { useToast } from "../context/ToastContext";
import { useRefreshOnFocus } from "../hooks/useRefreshOnFocus";
import { peso } from "../utils/format";
import { AppointmentCard, OrderCard, ReservationCard } from "../components/account/BookingCards";
import { PaymentModal } from "../components/account/PaymentModal";
import { PaymentsPanel } from "../components/account/PaymentsPanel";
import { ProfilePanel } from "../components/account/ProfilePanel";
import { ConfirmDialog } from "../components/ConfirmDialog";

const TABS = [
  { key: "garage", label: "My Garage", icon: Car },
  { key: "orders", label: "My Orders", icon: Package },
  { key: "payments", label: "Payments & Invoices", icon: Receipt },
  { key: "appointments", label: "Appointments", icon: CalendarCheck },
  { key: "profile", label: "Profile", icon: User },
];
// Links shared before the page was split into tabs
const OLD_HASHES = { reservations: "garage", invoices: "payments" };
const PAYABLE = ["unpaid", "rejected", "partially_paid"];
const CLOSED = ["cancelled", "rejected", "completed", "no_show"];
const CANCEL_PATHS = {
  reservation: (id) => `/sales/my/reservations/${id}/cancel`,
  order: (id) => `/orders/my/part-orders/${id}/cancel`,
  appointment: (id) => `/sales/my/appointments/${id}/cancel`,
};

function paymentTarget(type, record) {
  return {
    type,
    id: record.id,
    code: type === "reservation" ? record.reference_code : record.order_number,
    label:
      type === "reservation"
        ? record.vehicle_label
        : record.items.map((i) => `${i.quantity}× ${i.part_name}`).join(", "),
    amountDue: record.amount_due,
    balance: record.balance ?? record.amount_due,
    paymentFor: record.payment_for || "full",
    method: type === "reservation" ? record.preferred_payment_method : record.payment_method,
  };
}

function RecordList({ records, emptyText, emptyLink, emptyLinkLabel, renderCard }) {
  const [filter, setFilter] = useState("active");
  const groups = {
    active: records.filter((r) => !CLOSED.includes(r.status)),
    history: records.filter((r) => CLOSED.includes(r.status)),
  };

  if (records.length === 0) {
    return (
      <div className="py-14 px-6 text-center rounded-xl bg-[#141418] border border-white/10">
        <p className="text-sm text-zinc-300">{emptyText}</p>
        <Link to={emptyLink} className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-xs font-semibold transition">
          {emptyLinkLabel}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="inline-flex p-1 rounded-lg bg-[#141418] border border-white/10 text-xs font-semibold">
        {[["active", "Active"], ["history", "History"]].map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`px-4 py-2 rounded-md transition cursor-pointer ${filter === key ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"}`}
          >
            {label} ({groups[key].length})
          </button>
        ))}
      </div>
      {groups[filter].length === 0 ? (
        <div className="p-8 rounded-xl bg-[#141418] border border-white/10 text-xs text-zinc-400">
          {filter === "active" ? "Nothing active right now." : "Completed and cancelled records will appear here."}
        </div>
      ) : (
        <div key={filter} className="grid lg:grid-cols-2 gap-5 items-start animate-page-enter">
          {groups[filter].map(renderCard)}
        </div>
      )}
    </div>
  );
}

export function MyBookingsPage() {
  const { showToast } = useToast();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const hash = location.hash.slice(1);
  const requested = params.get("tab") || OLD_HASHES[hash] || hash;
  const tab = TABS.some((t) => t.key === requested) ? requested : "garage";

  async function loadAll() {
    try {
      const [sales, orders, accounting] = await Promise.all([
        apiRequest("/sales/my"),
        apiRequest("/orders/my"),
        apiRequest("/accounting/my"),
      ]);
      const next = { ...sales, orders, ...accounting };
      setData(next);
      setError("");
      return next;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }

  function openPayment(records, type, record, editing = null) {
    const previous =
      record.payment_status === "rejected" ? latestPayment(records.payments, type, record.id) : null;
    setPaying({ target: paymentTarget(type, record), editing, previous });
  }

  // After an online checkout, ?pay=<type>:<id> opens the payment instructions straight away
  useEffect(() => {
    loadAll().then((loaded) => {
      const [type, id] = (params.get("pay") || "").split(":");
      if (!loaded || !id) return;
      const record = (type === "reservation" ? loaded.reservations : loaded.orders).find((r) => r.id === id);
      if (record && PAYABLE.includes(record.payment_status) && !CLOSED.includes(record.status)) {
        openPayment(loaded, type, record);
      }
      setParams({ tab }, { replace: true });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useRefreshOnFocus(loadAll);

  // On phones the tab strip scrolls, so bring the open tab into view
  const activeTab = useRef(null);
  const loaded = Boolean(data); // the count badges change the tab widths
  useEffect(() => {
    activeTab.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [tab, loaded]);

  async function confirmCancel() {
    setCancelBusy(true);
    setCancelError("");
    try {
      await apiRequest(CANCEL_PATHS[cancelling.kind](cancelling.id), { method: "POST" });
      showToast({ title: `Your ${cancelling.kind} was cancelled`, description: cancelling.name });
      setCancelling(null);
      await loadAll();
    } catch (err) {
      setCancelError(err.message);
    } finally {
      setCancelBusy(false);
    }
  }

  function askCancel(kind, id, name, paymentStatus) {
    setCancelError("");
    setCancelling({ kind, id, name, paymentStatus });
  }

  function editPayment(payment) {
    const type = payment.target_type;
    const list = type === "reservation" ? data.reservations : data.orders;
    const record = list.find((r) => r.id === (payment.reservation_id || payment.part_order_id));
    if (record) openPayment(data, type, record, payment);
  }

  function cardActions(type, kind, record, name) {
    const payment = latestPayment(data.payments, type, record.id);
    return {
      payment,
      onPay: () => openPayment(data, type, record),
      onEditPayment: () => editPayment(payment),
      onCancel: () => askCancel(kind, record.id, name, record.payment_status),
    };
  }

  const counts = data && {
    garage: data.reservations.filter((r) => !CLOSED.includes(r.status)).length,
    orders: data.orders.filter((o) => !CLOSED.includes(o.status)).length,
    appointments: data.appointments.filter((a) => !CLOSED.includes(a.status)).length,
  };
  const toPay = data
    ? [...data.reservations, ...data.orders].filter(
        (r) => PAYABLE.includes(r.payment_status) && !CLOSED.includes(r.status)
      )
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">My Garage & Orders</h1>
        <p className="text-sm text-zinc-400 mt-1.5">
          {toPay.length > 0
            ? `${toPay.length} ${toPay.length === 1 ? "item is" : "items are"} waiting for payment, ${peso(
                toPay.reduce((sum, r) => sum + Number(r.amount_due), 0)
              )} due now.`
            : "Follow your vehicles, parts, payments, and appointments."}
        </p>
      </div>

      <nav aria-label="Account sections" className="-mx-4 sm:mx-0 px-4 sm:px-0 flex gap-1 overflow-x-auto [scrollbar-width:none] border-b border-white/10">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            ref={tab === key ? activeTab : undefined}
            aria-current={tab === key ? "page" : undefined}
            onClick={() => setParams({ tab: key }, { replace: true })}
            className={`inline-flex items-center gap-2 px-3.5 py-3 text-xs font-semibold whitespace-nowrap border-b-2 transition cursor-pointer ${
              tab === key ? "border-[#D71920] text-white" : "border-transparent text-zinc-400 hover:text-white"
            }`}
          >
            <Icon className="w-4 h-4" /> {label}
            {counts?.[key] > 0 && <span className="px-1.5 rounded-full bg-white/15 text-[10px] font-mono">{counts[key]}</span>}
          </button>
        ))}
      </nav>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg text-xs bg-red-500/10 border border-red-500/40 text-red-200 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={loadAll} className="font-semibold underline cursor-pointer">Try again</button>
        </div>
      )}

      {tab === "profile" ? (
        <div className="animate-page-enter"><ProfilePanel /></div>
      ) : !data ? (
        !error && (
          <div className="grid lg:grid-cols-2 gap-5" aria-label="Loading your records">
            {[0, 1].map((i) => <div key={i} className="h-72 rounded-xl bg-white/5 animate-pulse" />)}
          </div>
        )
      ) : (
        <div key={tab} className="animate-page-enter">
          {tab === "garage" && (
            <RecordList
              records={data.reservations}
              emptyText="You have not reserved a vehicle yet."
              emptyLink="/vehicles"
              emptyLinkLabel="Browse vehicles"
              renderCard={(r) => (
                <ReservationCard key={r.id} reservation={r} {...cardActions("reservation", "reservation", r, r.vehicle_label)} />
              )}
            />
          )}
          {tab === "orders" && (
            <RecordList
              records={data.orders}
              emptyText="You have not ordered any parts yet."
              emptyLink="/parts"
              emptyLinkLabel="Browse parts & gear"
              renderCard={(o) => (
                <OrderCard key={o.id} order={o} {...cardActions("part_order", "order", o, o.order_number)} />
              )}
            />
          )}
          {tab === "appointments" && (
            <RecordList
              records={data.appointments}
              emptyText="You have no showroom appointments."
              emptyLink="/vehicles"
              emptyLinkLabel="Pick a vehicle to view"
              renderCard={(a) => (
                <AppointmentCard key={a.id} appointment={a} onCancel={() => askCancel("appointment", a.id, a.vehicle_label)} />
              )}
            />
          )}
          {tab === "payments" && (
            <PaymentsPanel payments={data.payments} invoices={data.invoices} onEdit={editPayment} />
          )}
        </div>
      )}

      {paying && (
        <PaymentModal
          {...paying}
          onClose={() => setPaying(null)}
          onSubmitted={async (action) => {
            setPaying(null);
            showToast({
              title: action === "updated" ? "Payment proof updated" : "Payment proof submitted",
              description: "Accounting will review it. The result will appear here.",
            });
            await loadAll();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(cancelling)}
        title={`Cancel this ${cancelling?.kind}?`}
        message={
          <>
            <strong className="text-white">{cancelling?.name}</strong>
            <p className="mt-2">
              {cancelling?.kind === "reservation" && "The unit will be released and other customers can reserve it. "}
              {cancelling?.kind === "order" && "The items will go back to stock. "}
              This cannot be undone.
            </p>
            {cancelling?.paymentStatus === "pending" && (
              <p className="mt-2 text-amber-300">
                You already sent a payment proof. If you have paid, contact CARPESO about your refund.
              </p>
            )}
          </>
        }
        confirmLabel={`Yes, cancel ${cancelling?.kind}`}
        cancelLabel="Keep it"
        busy={cancelBusy}
        error={cancelError}
        onConfirm={confirmCancel}
        onCancel={() => setCancelling(null)}
      />
    </div>
  );
}

function latestPayment(payments, type, id) {
  // The API returns newest first
  return payments.find((p) => p.target_type === type && (p.reservation_id || p.part_order_id) === id);
}
