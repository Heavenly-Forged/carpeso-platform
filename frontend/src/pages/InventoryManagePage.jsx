import { useEffect, useState } from "react";
import { ArrowUpDown, Plus, X } from "lucide-react";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";

export function InventoryManagePage() {
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState("vehicles");
  const [vehicles, setVehicles] = useState([]);
  const [parts, setParts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [banner, setBanner] = useState({ type: "", text: "" });

  // Vehicle Modal
  const [showVehModal, setShowVehModal] = useState(false);
  const [vehForm, setVehForm] = useState({
    sku: "",
    category: "car",
    condition: "brand_new",
    brand: "",
    model: "",
    year: 2026,
    price: "",
    description: "",
    engine: "",
    transmission: "",
    mileage: "0 km",
    color: "",
    image_url: "",
    is_featured: true,
  });

  // Part Modal
  const [showPartModal, setShowPartModal] = useState(false);
  const [partForm, setPartForm] = useState({
    sku: "",
    name: "",
    category: "Engine",
    compatible_with: "",
    price: "",
    stock_quantity: 10,
    reorder_level: 3,
    image_url: "",
    description: "",
  });

  // Stock Adjust Modal
  const [adjustPart, setAdjustPart] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    movement_type: "restock",
    quantity_delta: 5,
    notes: "",
  });

  async function loadData() {
    try {
      const [vData, pData, mData] = await Promise.all([
        apiRequest("/inventory/vehicles"),
        apiRequest("/inventory/parts"),
        apiRequest("/inventory/movements"),
      ]);
      setVehicles(vData);
      setParts(pData);
      setMovements(mData);
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreateVehicle(e) {
    e.preventDefault();
    try {
      await apiRequest("/inventory/vehicles", {
        method: "POST",
        body: JSON.stringify({
          sku: vehForm.sku,
          category: vehForm.category,
          condition: vehForm.condition,
          brand: vehForm.brand,
          model: vehForm.model,
          year: Number(vehForm.year),
          price: Number(vehForm.price),
          description: vehForm.description || null,
          is_featured: vehForm.is_featured,
          specs: {
            engine: vehForm.engine,
            transmission: vehForm.transmission,
            mileage: vehForm.mileage,
            color: vehForm.color,
          },
          images: vehForm.image_url ? [{ image_url: vehForm.image_url, is_primary: true }] : [],
        }),
      });
      setShowVehModal(false);
      setBanner({ type: "success", text: "Vehicle added to showroom inventory." });
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleVehicleStatusChange(vehId, newStatus) {
    try {
      await apiRequest(`/inventory/vehicles/${vehId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      setBanner({ type: "success", text: `Vehicle status updated to ${newStatus}.` });
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleCreatePart(e) {
    e.preventDefault();
    try {
      await apiRequest("/inventory/parts", {
        method: "POST",
        body: JSON.stringify({
          ...partForm,
          price: Number(partForm.price),
          stock_quantity: Number(partForm.stock_quantity),
          reorder_level: Number(partForm.reorder_level),
        }),
      });
      setShowPartModal(false);
      setBanner({ type: "success", text: "Part created and logged." });
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleStockAdjust(e) {
    e.preventDefault();
    try {
      await apiRequest(`/inventory/parts/${adjustPart.id}/stock`, {
        method: "POST",
        body: JSON.stringify({
          movement_type: adjustForm.movement_type,
          quantity_delta: Number(adjustForm.quantity_delta),
          notes: adjustForm.notes || null,
        }),
      });
      setAdjustPart(null);
      setBanner({ type: "success", text: "Part stock updated and movement recorded." });
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tight">Catalog & Inventory</h2>
          <p className="text-xs text-[#858585]">
            Manage company-owned vehicles, parts stock levels, and inventory movement history.
          </p>
        </div>

        <div className="flex gap-2">
          {[
            { id: "vehicles", label: `Vehicles (${vehicles.length})` },
            { id: "parts", label: `Parts & Gear (${parts.length})` },
            { id: "movements", label: "Stock Ledger" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                tab === t.id
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-white text-[#111111] border-black/15"
              }`}
            >
              {t.label}
            </button>
          ))}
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

      {tab === "vehicles" && (
        <div className="bg-white border border-black/10">
          <div className="p-4 border-b border-black/10 flex justify-between items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-[#858585]">
              Company Vehicle Fleet
            </span>
            {hasPermission("catalog:write") && (
              <button
                onClick={() => setShowVehModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Vehicle
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                  <th className="py-3 px-4">SKU / Unit</th>
                  <th className="py-3 px-4">Category & Condition</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {vehicles.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] text-[#858585]">{v.sku}</div>
                      <div className="font-bold">
                        {v.year} {v.brand} {v.model}
                      </div>
                    </td>
                    <td className="py-3 px-4 uppercase text-[11px]">
                      {v.category} · {v.condition.replace("_", " ")}
                    </td>
                    <td className="py-3 px-4 font-bold">PHP {Number(v.price).toLocaleString()}</td>
                    <td className="py-3 px-4">
                      <select
                        value={v.status}
                        disabled={!hasPermission("catalog:write")}
                        onChange={(e) => handleVehicleStatusChange(v.id, e.target.value)}
                        className="px-2.5 py-1 border border-black/15 bg-[#F2F2F2] uppercase text-[11px] font-bold"
                      >
                        <option value="available">Available</option>
                        <option value="reserved">Reserved</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="sold">Sold</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "parts" && (
        <div className="bg-white border border-black/10">
          <div className="p-4 border-b border-black/10 flex justify-between items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-[#858585]">
              Parts & Riding Gear Stock
            </span>
            {hasPermission("catalog:write") && (
              <button
                onClick={() => setShowPartModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Part
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                  <th className="py-3 px-4">SKU / Item</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Unit Price</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {parts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] text-[#858585]">{p.sku}</div>
                      <div className="font-bold">{p.name}</div>
                    </td>
                    <td className="py-3 px-4">{p.category}</td>
                    <td className="py-3 px-4 font-bold">PHP {Number(p.price).toLocaleString()}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 text-[11px] font-bold ${
                          p.is_low_stock
                            ? "bg-red-100 text-[#D71920]"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {p.stock_quantity} units {p.is_low_stock ? "(LOW)" : ""}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {hasPermission("inventory:adjust") && (
                        <button
                          onClick={() => {
                            setAdjustPart(p);
                            setAdjustForm({ movement_type: "restock", quantity_delta: 5, notes: "" });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#111111] text-white text-[11px] uppercase cursor-pointer"
                        >
                          <ArrowUpDown className="w-3 h-3" /> Adjust Stock
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "movements" && (
        <div className="bg-white border border-black/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Delta</th>
                <th className="py-3 px-4">Stock Change</th>
                <th className="py-3 px-4">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#858585]">
                    {new Date(m.created_at).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-semibold">{m.item_label}</td>
                  <td className="py-3 px-4 uppercase font-mono text-[11px]">{m.movement_type}</td>
                  <td
                    className={`py-3 px-4 font-mono font-bold ${
                      m.quantity_delta > 0 ? "text-emerald-700" : "text-[#D71920]"
                    }`}
                  >
                    {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px]">
                    {m.previous_stock} → {m.new_stock}
                  </td>
                  <td className="py-3 px-4 text-[#858585]">{m.performed_by_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Vehicle Modal */}
      {showVehModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white text-[#111111] w-full max-w-lg border border-black/20 p-6 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-black/10">
              <h3 className="text-sm font-black uppercase">Add Showroom Vehicle</h3>
              <button onClick={() => setShowVehModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateVehicle} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block uppercase text-[#858585] mb-1">SKU *</label>
                  <input
                    required
                    placeholder="VEH-CAR-003"
                    value={vehForm.sku}
                    onChange={(e) => setVehForm({ ...vehForm, sku: e.target.value })}
                    className="w-full border border-black/20 px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block uppercase text-[#858585] mb-1">Category *</label>
                  <select
                    value={vehForm.category}
                    onChange={(e) => setVehForm({ ...vehForm, category: e.target.value })}
                    className="w-full border border-black/20 px-2.5 py-2 bg-white"
                  >
                    <option value="car">Car</option>
                    <option value="motorcycle">Motorcycle</option>
                  </select>
                </div>
                <div>
                  <label className="block uppercase text-[#858585] mb-1">Condition *</label>
                  <select
                    value={vehForm.condition}
                    onChange={(e) => setVehForm({ ...vehForm, condition: e.target.value })}
                    className="w-full border border-black/20 px-2.5 py-2 bg-white"
                  >
                    <option value="brand_new">Brand New</option>
                    <option value="second_hand">Second-Hand</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block uppercase text-[#858585] mb-1">Brand *</label>
                  <input
                    required
                    placeholder="Nissan"
                    value={vehForm.brand}
                    onChange={(e) => setVehForm({ ...vehForm, brand: e.target.value })}
                    className="w-full border border-black/20 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="block uppercase text-[#858585] mb-1">Model *</label>
                  <input
                    required
                    placeholder="Z Performance"
                    value={vehForm.model}
                    onChange={(e) => setVehForm({ ...vehForm, model: e.target.value })}
                    className="w-full border border-black/20 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="block uppercase text-[#858585] mb-1">Year *</label>
                  <input
                    type="number"
                    required
                    value={vehForm.year}
                    onChange={(e) => setVehForm({ ...vehForm, year: e.target.value })}
                    className="w-full border border-black/20 px-2.5 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block uppercase text-[#858585] mb-1">Price (PHP) *</label>
                  <input
                    type="number"
                    required
                    placeholder="3800000"
                    value={vehForm.price}
                    onChange={(e) => setVehForm({ ...vehForm, price: e.target.value })}
                    className="w-full border border-black/20 px-2.5 py-2"
                  />
                </div>
                <div>
                  <label className="block uppercase text-[#858585] mb-1">Primary Image URL</label>
                  <input
                    placeholder="https://..."
                    value={vehForm.image_url}
                    onChange={(e) => setVehForm({ ...vehForm, image_url: e.target.value })}
                    className="w-full border border-black/20 px-2.5 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Engine (e.g. 3.0L Twin-Turbo V6)"
                  value={vehForm.engine}
                  onChange={(e) => setVehForm({ ...vehForm, engine: e.target.value })}
                  className="border border-black/20 px-2.5 py-2"
                />
                <input
                  placeholder="Transmission (e.g. 6-Speed Manual)"
                  value={vehForm.transmission}
                  onChange={(e) => setVehForm({ ...vehForm, transmission: e.target.value })}
                  className="border border-black/20 px-2.5 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowVehModal(false)}
                  className="px-4 py-2 border border-black/20 uppercase cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#D71920] text-white font-bold uppercase cursor-pointer"
                >
                  Publish Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Part Modal */}
      {showPartModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white text-[#111111] w-full max-w-md border border-black/20 p-6 text-xs">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-black/10">
              <h3 className="text-sm font-black uppercase">Add Part / Gear</h3>
              <button onClick={() => setShowPartModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePart} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="SKU (e.g. PRT-SUS-005)"
                  value={partForm.sku}
                  onChange={(e) => setPartForm({ ...partForm, sku: e.target.value })}
                  className="border border-black/20 px-2.5 py-2 font-mono"
                />
                <input
                  required
                  placeholder="Category (e.g. Suspension)"
                  value={partForm.category}
                  onChange={(e) => setPartForm({ ...partForm, category: e.target.value })}
                  className="border border-black/20 px-2.5 py-2"
                />
              </div>
              <input
                required
                placeholder="Part Name *"
                value={partForm.name}
                onChange={(e) => setPartForm({ ...partForm, name: e.target.value })}
                className="w-full border border-black/20 px-2.5 py-2"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  required
                  placeholder="Price (PHP)"
                  value={partForm.price}
                  onChange={(e) => setPartForm({ ...partForm, price: e.target.value })}
                  className="border border-black/20 px-2.5 py-2"
                />
                <input
                  type="number"
                  required
                  placeholder="Initial Stock"
                  value={partForm.stock_quantity}
                  onChange={(e) => setPartForm({ ...partForm, stock_quantity: e.target.value })}
                  className="border border-black/20 px-2.5 py-2"
                />
                <input
                  type="number"
                  required
                  placeholder="Reorder Level"
                  value={partForm.reorder_level}
                  onChange={(e) => setPartForm({ ...partForm, reorder_level: e.target.value })}
                  className="border border-black/20 px-2.5 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPartModal(false)}
                  className="px-4 py-2 border border-black/20 uppercase cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#D71920] text-white font-bold uppercase cursor-pointer"
                >
                  Save Part
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjust Modal */}
      {adjustPart && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white text-[#111111] w-full max-w-md border border-black/20 p-6 text-xs">
            <h3 className="text-sm font-black uppercase mb-1">
              Adjust Stock — {adjustPart.name}
            </h3>
            <p className="text-[#858585] mb-4">Current Stock: {adjustPart.stock_quantity} units</p>
            <form onSubmit={handleStockAdjust} className="space-y-3">
              <select
                value={adjustForm.movement_type}
                onChange={(e) => setAdjustForm({ ...adjustForm, movement_type: e.target.value })}
                className="w-full border border-black/20 px-2.5 py-2 bg-white"
              >
                <option value="restock">Restock (+)</option>
                <option value="adjustment">Manual Adjustment (+/-)</option>
                <option value="damage">Damage / Write-off (-)</option>
              </select>
              <input
                type="number"
                required
                placeholder="Quantity Delta (e.g. 5 or -2)"
                value={adjustForm.quantity_delta}
                onChange={(e) => setAdjustForm({ ...adjustForm, quantity_delta: e.target.value })}
                className="w-full border border-black/20 px-2.5 py-2"
              />
              <input
                placeholder="Reason / Reference note"
                value={adjustForm.notes}
                onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
                className="w-full border border-black/20 px-2.5 py-2"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustPart(null)}
                  className="px-4 py-2 border border-black/20 uppercase cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111111] text-white font-bold uppercase cursor-pointer"
                >
                  Record Movement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
