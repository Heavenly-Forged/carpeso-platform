import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiRequest } from "../services/api";

export function OrdersManagePage() {
  const [tab, setTab] = useState("orders");
  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [resStagesMap, setResStagesMap] = useState({});
  const [banner, setBanner] = useState({ type: "", text: "" });

  async function loadAll() {
    try {
      const [ordersData, resData] = await Promise.all([
        apiRequest("/orders/manage/part-orders").catch(() => []),
        apiRequest("/sales/manage/reservations").catch(() => []),
      ]);
      setOrders(ordersData);
      setReservations(resData);

      const entries = await Promise.all(
        resData.map(async (r) => {
          const stages = await apiRequest(`/orders/reservations/${r.id}/progress`).catch(() => []);
          return [r.id, stages];
        })
      );
      setResStagesMap(Object.fromEntries(entries));
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleOrderStatus(orderId, status) {
    try {
      await apiRequest(`/orders/manage/part-orders/${orderId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setBanner({ type: "success", text: `Order updated to ${status}.` });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleStageUpdate(stageId, status) {
    try {
      await apiRequest(`/orders/manage/progress/${stageId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setBanner({ type: "success", text: "Purchase progress milestone updated." });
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
            Orders Fulfillment & Purchase Progress
          </h2>
          <p className="text-xs text-[#858585]">
            Fulfill customer parts orders and advance multi-department vehicle release milestones.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab("orders")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
              tab === "orders"
                ? "bg-[#111111] text-white border-[#111111]"
                : "bg-white text-[#111111] border-black/15"
            }`}
          >
            Parts Orders ({orders.length})
          </button>
          <button
            onClick={() => setTab("vehicle_progress")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
              tab === "vehicle_progress"
                ? "bg-[#111111] text-white border-[#111111]"
                : "bg-white text-[#111111] border-black/15"
            }`}
          >
            Vehicle Progress ({reservations.length})
          </button>
        </div>
      </div>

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

      {tab === "orders" && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white border border-black/10 p-8 text-center text-xs text-[#858585]">
              No parts orders placed yet.
            </div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="bg-white border border-black/10 p-5 space-y-4 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-black/10">
                  <div>
                    <span className="font-mono font-bold text-[#D71920]">{o.order_number}</span>
                    <span className="mx-2 text-[#858585]">·</span>
                    <span className="font-bold">{o.customer_name}</span>
                    <span className="text-[#858585] ml-1">({o.customer_email})</span>
                    <div className="text-[11px] text-[#858585] uppercase mt-0.5">
                      {o.fulfillment_method} · {o.payment_method.replace("_", " ")} · Total:{" "}
                      <strong className="text-[#111111]">
                        PHP {Number(o.total_amount).toLocaleString()}
                      </strong>
                    </div>
                  </div>

                  <select
                    value={o.status}
                    onChange={(e) => handleOrderStatus(o.id, e.target.value)}
                    className="px-3 py-1.5 border border-black/15 bg-[#F2F2F2] uppercase text-[11px] font-bold"
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="preparing">Preparing / Packing</option>
                    <option value="ready">Ready / Dispatched</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled (Restock)</option>
                  </select>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#858585] mb-1.5">
                      Line Items
                    </div>
                    <ul className="space-y-1">
                      {o.items.map((item) => (
                        <li key={item.id} className="flex justify-between">
                          <span>
                            {item.quantity}x {item.part_name} ({item.part_sku})
                          </span>
                          <span className="font-mono font-semibold">
                            PHP {Number(item.subtotal).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#858585] mb-1.5">
                      Fulfillment Milestones
                    </div>
                    <div className="space-y-1.5">
                      {o.progress_stages.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between bg-[#F2F2F2] px-2.5 py-1.5"
                        >
                          <span>
                            {s.step_order}. {s.stage_label}{" "}
                            <span className="text-[10px] text-[#858585]">({s.owner_department})</span>
                          </span>
                          <select
                            value={s.status}
                            onChange={(e) => handleStageUpdate(s.id, e.target.value)}
                            className="border border-black/15 bg-white px-2 py-0.5 text-[10px] uppercase font-bold"
                          >
                            <option value="pending">Pending</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "vehicle_progress" && (
        <div className="space-y-4">
          {reservations.length === 0 ? (
            <div className="bg-white border border-black/10 p-8 text-center text-xs text-[#858585]">
              No vehicle reservations to track yet.
            </div>
          ) : (
            reservations.map((r) => (
              <div key={r.id} className="bg-white border border-black/10 p-5 space-y-3 text-xs">
                <div className="flex justify-between items-center pb-2 border-b border-black/10">
                  <div>
                    <span className="font-mono font-bold text-[#D71920]">{r.reference_code}</span> —{" "}
                    <strong>{r.vehicle_label}</strong> ({r.customer_name})
                  </div>
                  <span className="px-2.5 py-0.5 bg-[#111111] text-white uppercase text-[10px] font-bold">
                    {r.status}
                  </span>
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(resStagesMap[r.id] || []).map((s) => (
                    <div
                      key={s.id}
                      className="p-3 bg-[#F2F2F2] border border-black/10 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="text-[10px] uppercase font-bold text-[#D71920]">
                          Step {s.step_order} · {s.owner_department}
                        </div>
                        <div className="font-bold mt-0.5">{s.stage_label}</div>
                      </div>
                      <select
                        value={s.status}
                        onChange={(e) => handleStageUpdate(s.id, e.target.value)}
                        className="w-full border border-black/15 bg-white px-2 py-1 text-[11px] uppercase font-bold"
                      >
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
