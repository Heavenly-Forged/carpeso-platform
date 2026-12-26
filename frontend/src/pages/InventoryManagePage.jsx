import { useEffect, useState } from "react";
import { FileSpreadsheet, Loader2, Plus, X } from "lucide-react";
import { apiRequest } from "../services/api";
import { ResponsiveTable } from "../components/ResponsiveTable";
import { useAuth } from "../context/AuthContext";
import { StatusBadge } from "../components/StatusBadge";
import { ReportModal } from "../components/ReportModal";
import { ProductImageField } from "../components/ProductImageField";

const EMPTY_VEHICLE = {
  sku: "",
  category: "car",
  condition: "brand_new",
  brand: "",
  model: "",
  year: new Date().getFullYear(),
  price: "",
  mileage: "",
  transmission: "Automatic",
  fuel_type: "Gasoline",
  engine: "",
  color: "",
  primary_image_url: "",
  description: "",
};
const SPEC_FIELDS = ["engine", "transmission", "fuel_type", "mileage", "color"];
const EMPTY_PART = {
  sku: "",
  category: "Brakes",
  name: "",
  compatible_with: "",
  price: "",
  stock_quantity: 10,
  reorder_level: 3,
  image_url: "",
  description: "",
};

export function InventoryManagePage() {
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState("vehicles");
  const [vehicles, setVehicles] = useState([]);
  const [parts, setParts] = useState([]);
  const [banner, setBanner] = useState({ type: "", text: "" });
  const [reportOpen, setReportOpen] = useState(false);

  const [showVehicleModal, setShowVehicleModal] = useState(false);
  const [vImgMode, setVImgMode] = useState("url");
  const [vImgFile, setVImgFile] = useState(null);
  const [savingVehicle, setSavingVehicle] = useState(false);
  const [vForm, setVForm] = useState(EMPTY_VEHICLE);

  const [showPartModal, setShowPartModal] = useState(false);
  const [pImgMode, setPImgMode] = useState("url");
  const [pImgFile, setPImgFile] = useState(null);
  const [savingPart, setSavingPart] = useState(false);
  const [pForm, setPForm] = useState(EMPTY_PART);

  const [formError, setFormError] = useState("");
  const [stockModal, setStockModal] = useState(null);
  const [movementType, setMovementType] = useState("restock");
  const [deltaQty, setDeltaQty] = useState(5);
  const [reason, setReason] = useState("Supplier restock");

  async function loadAll() {
    try {
      // The management lists also include sold, maintenance and inactive items
      const [vData, pData] = await Promise.all([
        apiRequest("/inventory/vehicles"),
        apiRequest("/inventory/parts"),
      ]);
      setVehicles(vData);
      setParts(pData);
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function uploadImageIfNeeded(mode, file, currentUrl) {
    if (mode === "upload" && file) {
      const formData = new FormData();
      formData.append("file", file);
      const uploaded = await apiRequest("/inventory/upload-image", {
        method: "POST",
        body: formData,
      });
      return uploaded.image_url;
    }
    return currentUrl.trim() || null;
  }

  async function handleCreateVehicle(e) {
    e.preventDefault();
    setFormError("");
    setSavingVehicle(true);
    try {
      const resolvedImageUrl = await uploadImageIfNeeded(
        vImgMode,
        vImgFile,
        vForm.primary_image_url
      );

      await apiRequest("/inventory/vehicles", {
        method: "POST",
        body: JSON.stringify({
          sku: vForm.sku,
          category: vForm.category,
          condition: vForm.condition,
          brand: vForm.brand,
          model: vForm.model,
          year: Number(vForm.year),
          price: vForm.price,
          description: vForm.description.trim() || null,
          specs: Object.fromEntries(
            SPEC_FIELDS.map((key) => [key, vForm[key].trim()]).filter(([, value]) => value)
          ),
          images: resolvedImageUrl ? [{ image_url: resolvedImageUrl, is_primary: true }] : [],
        }),
      });
      setShowVehicleModal(false);
      setVForm(EMPTY_VEHICLE);
      setVImgFile(null);
      setVImgMode("url");
      setBanner({ type: "success", text: "Vehicle added to showroom inventory." });
      loadAll();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSavingVehicle(false);
    }
  }

  async function handleVehicleStatus(id, status) {
    try {
      await apiRequest(`/inventory/vehicles/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleCreatePart(e) {
    e.preventDefault();
    setFormError("");
    setSavingPart(true);
    try {
      const resolvedImageUrl = await uploadImageIfNeeded(pImgMode, pImgFile, pForm.image_url);

      await apiRequest("/inventory/parts", {
        method: "POST",
        body: JSON.stringify({
          ...pForm,
          image_url: resolvedImageUrl,
          price: pForm.price,
          compatible_with: pForm.compatible_with.trim() || null,
          description: pForm.description.trim() || null,
          stock_quantity: Number(pForm.stock_quantity),
          reorder_level: Number(pForm.reorder_level),
        }),
      });
      setShowPartModal(false);
      setPForm(EMPTY_PART);
      setPImgFile(null);
      setPImgMode("url");
      setBanner({ type: "success", text: "Part created in catalog." });
      loadAll();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSavingPart(false);
    }
  }

  async function handleAdjustStock(e) {
    e.preventDefault();
    setFormError("");
    if (!stockModal) return;
    try {
      await apiRequest(`/inventory/parts/${stockModal.id}/stock`, {
        method: "POST",
        body: JSON.stringify({
          movement_type: movementType,
          quantity_delta: movementType === "adjustment" ? Number(deltaQty) : Number(deltaQty) * (movementType === "damage" ? -1 : 1),
          notes: reason,
        }),
      });
      setStockModal(null);
      setBanner({ type: "success", text: "Stock quantity updated & logged." });
      loadAll();
    } catch (err) {
      setFormError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">Catalog & Stock Inventory</h2>
          <p className="text-xs text-zinc-500">
            Manage vehicles, parts pricing, product images, and warehouse stock adjustments.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {hasPermission("catalog:read") && (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#D71920]" />
              Generate {tab === "vehicles" ? "Vehicle Stock" : "Parts Valuation"} Report
            </button>
          )}
          {hasPermission("catalog:write") && (
            <button
              type="button"
              onClick={() => {
                setFormError("");
                setShowVehicleModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Vehicle
            </button>
          )}
          {hasPermission("catalog:write") && (
            <button
              type="button"
              onClick={() => {
                setFormError("");
                setShowPartModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-zinc-300 hover:border-zinc-400 text-zinc-900 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Part
            </button>
          )}
        </div>
      </div>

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
        <button
          type="button"
          onClick={() => setTab("vehicles")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
            tab === "vehicles" ? "bg-zinc-900 text-white border-zinc-900" : "bg-white text-zinc-700 border-zinc-200"
          }`}
        >
          Vehicles ({vehicles.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("parts")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
            tab === "parts" ? "bg-zinc-900 text-white border-zinc-900" : "bg-white text-zinc-700 border-zinc-200"
          }`}
        >
          Parts & Gear ({parts.length})
        </button>
      </div>

      {tab === "vehicles" ? (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
          <ResponsiveTable>
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Preview</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Vehicle</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {vehicles.map((v) => (
                <tr key={v.id}>
                  <td className="py-2.5 px-4">
                    <div className="w-14 h-10 rounded bg-zinc-900 overflow-hidden flex items-center justify-center">
                      {v.images[0] ? (
                        <img
                          src={v.images[0].image_url}
                          alt={`${v.brand} ${v.model}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[9px] text-zinc-500">None</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-zinc-500">{v.sku}</td>
                  <td className="py-3 px-4 font-semibold">
                    {v.year} {v.brand} {v.model}
                  </td>
                  <td className="py-3 px-4 uppercase">{v.category}</td>
                  <td className="py-3 px-4 font-mono font-bold">PHP {Number(v.price).toLocaleString()}</td>
                  <td className="py-3 px-4 uppercase font-semibold text-[11px]"><StatusBadge status={v.status} variant="light" /></td>
                  <td className="py-3 px-4 text-right">
                    {hasPermission("catalog:write") && (
                      <select
                        value={v.status}
                        onChange={(e) => handleVehicleStatus(v.id, e.target.value)}
                        className="rounded-md border border-zinc-300 px-2 py-1 text-xs bg-white"
                      >
                        <option value="available">Available</option>
                        <option value="reserved">Reserved</option>
                        <option value="sold">Sold</option>
                        <option value="maintenance">Maintenance</option>
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
          <ResponsiveTable>
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Preview</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Part Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Stock</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {parts.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4">
                    <div className="w-12 h-10 rounded bg-zinc-900 overflow-hidden flex items-center justify-center">
                      {p.image_url ? (
                        <img
                          src={p.image_url}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[9px] text-zinc-500">None</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-zinc-500">{p.sku}</td>
                  <td className="py-3 px-4 font-semibold">{p.name}</td>
                  <td className="py-3 px-4">{p.category}</td>
                  <td className="py-3 px-4 font-mono font-bold">PHP {Number(p.price).toLocaleString()}</td>
                  <td className="py-3 px-4 font-mono">
                    <span
                      className={`font-bold ${
                        p.is_low_stock ? "text-[#D71920]" : "text-emerald-700"
                      }`}
                    >
                      {p.stock_quantity}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {hasPermission("inventory:adjust") && (
                      <button
                        type="button"
                        onClick={() => {
                          setStockModal(p);
                          setFormError("");
                          setMovementType("restock");
                          setDeltaQty(5);
                          setReason("Supplier restock");
                        }}
                        className="px-3 py-1 rounded-md border border-zinc-300 hover:border-[#D71920] text-[11px] font-semibold cursor-pointer"
                      >
                        Adjust Stock
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        </div>
      )}

      {/* Add Vehicle Modal */}
      {showVehicleModal && (
        <div className="modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="modal-panel bg-white rounded-xl w-full max-w-lg border border-zinc-200 p-6 text-xs shadow-2xl">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-zinc-200">
              <h3 className="font-display text-sm font-bold">Add Vehicle Listing</h3>
              <button type="button" onClick={() => setShowVehicleModal(false)} className="cursor-pointer text-zinc-400 hover:text-zinc-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateVehicle} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="SKU (e.g. VEH-CAR-004)" value={vForm.sku} onChange={(e) => setVForm({ ...vForm, sku: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
                <select value={vForm.category} onChange={(e) => setVForm({ ...vForm, category: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2 bg-white">
                  <option value="car">Car</option>
                  <option value="motorcycle">Motorcycle</option>
                </select>
                <select aria-label="Condition" value={vForm.condition} onChange={(e) => setVForm({ ...vForm, condition: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2 bg-white">
                  <option value="brand_new">Brand New</option>
                  <option value="second_hand">Second-Hand</option>
                </select>
                <input placeholder="Mileage (e.g. 12 km)" value={vForm.mileage} onChange={(e) => setVForm({ ...vForm, mileage: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
                <input required placeholder="Brand (e.g. Mazda)" value={vForm.brand} onChange={(e) => setVForm({ ...vForm, brand: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
                <input required placeholder="Model (e.g. MX-5 Miata)" value={vForm.model} onChange={(e) => setVForm({ ...vForm, model: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
                <input required type="number" placeholder="Year" value={vForm.year} onChange={(e) => setVForm({ ...vForm, year: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
                <input required type="number" step="0.01" min="0.01" placeholder="Price (PHP)" value={vForm.price} onChange={(e) => setVForm({ ...vForm, price: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
                <input placeholder="Transmission" value={vForm.transmission} onChange={(e) => setVForm({ ...vForm, transmission: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
                <input placeholder="Fuel Type" value={vForm.fuel_type} onChange={(e) => setVForm({ ...vForm, fuel_type: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
              </div>
              <input placeholder="Engine Spec" value={vForm.engine} onChange={(e) => setVForm({ ...vForm, engine: e.target.value })} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
              <input placeholder="Color" value={vForm.color} onChange={(e) => setVForm({ ...vForm, color: e.target.value })} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />

              <ProductImageField
                mode={vImgMode}
                onModeChange={setVImgMode}
                imageUrl={vForm.primary_image_url}
                onImageUrlChange={(val) => setVForm({ ...vForm, primary_image_url: val })}
                selectedFile={vImgFile}
                onFileChange={setVImgFile}
              />

              <textarea placeholder="Description" rows={2} value={vForm.description} onChange={(e) => setVForm({ ...vForm, description: e.target.value })} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
              {formError && <p role="alert" className="text-[#D71920] font-semibold">{formError}</p>}
              <button
                type="submit"
                disabled={savingVehicle}
                className="w-full py-2.5 rounded-lg bg-[#D71920] disabled:opacity-60 text-white font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                {savingVehicle ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving Vehicle...</> : "Save Vehicle"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Part Modal */}
      {showPartModal && (
        <div className="modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="modal-panel bg-white rounded-xl w-full max-w-md border border-zinc-200 p-6 text-xs shadow-2xl">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-zinc-200">
              <h3 className="font-display text-sm font-bold">Add Part / Gear</h3>
              <button type="button" onClick={() => setShowPartModal(false)} className="cursor-pointer text-zinc-400 hover:text-zinc-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePart} className="space-y-3">
              <input required placeholder="SKU (e.g. PRT-EXH-001)" value={pForm.sku} onChange={(e) => setPForm({ ...pForm, sku: e.target.value })} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
              <input required placeholder="Category (e.g. Exhaust, Brakes)" value={pForm.category} onChange={(e) => setPForm({ ...pForm, category: e.target.value })} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
              <input required placeholder="Part Name" value={pForm.name} onChange={(e) => setPForm({ ...pForm, name: e.target.value })} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
              <input placeholder="Compatible with (optional)" value={pForm.compatible_with} onChange={(e) => setPForm({ ...pForm, compatible_with: e.target.value })} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
              <div className="grid grid-cols-2 gap-3">
                <input required type="number" min="0" step="1" aria-label="Low-stock alert level" placeholder="Low-stock alert at" value={pForm.reorder_level} onChange={(e) => setPForm({ ...pForm, reorder_level: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
                <input required type="number" step="0.01" min="0.01" placeholder="Price (PHP)" value={pForm.price} onChange={(e) => setPForm({ ...pForm, price: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
                <input required type="number" placeholder="Initial Stock" value={pForm.stock_quantity} onChange={(e) => setPForm({ ...pForm, stock_quantity: e.target.value })} className="rounded-lg border border-zinc-300 px-3 py-2" />
              </div>

              <ProductImageField
                mode={pImgMode}
                onModeChange={setPImgMode}
                imageUrl={pForm.image_url}
                onImageUrlChange={(val) => setPForm({ ...pForm, image_url: val })}
                selectedFile={pImgFile}
                onFileChange={setPImgFile}
              />

              <textarea placeholder="Description" rows={2} value={pForm.description} onChange={(e) => setPForm({ ...pForm, description: e.target.value })} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
              {formError && <p role="alert" className="text-[#D71920] font-semibold">{formError}</p>}
              <button
                type="submit"
                disabled={savingPart}
                className="w-full py-2.5 rounded-lg bg-[#D71920] disabled:opacity-60 text-white font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                {savingPart ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving Part...</> : "Save Part"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {stockModal && (
        <div className="modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="modal-panel bg-white rounded-xl w-full max-w-sm border border-zinc-200 p-6 text-xs shadow-2xl">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-zinc-200">
              <h3 className="font-display text-sm font-bold">Adjust Stock — {stockModal.sku}</h3>
              <button type="button" onClick={() => setStockModal(null)} className="cursor-pointer text-zinc-400 hover:text-zinc-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdjustStock} className="space-y-3">
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Type of change</label>
                <select value={movementType} onChange={(e) => setMovementType(e.target.value)} className="w-full rounded-lg border border-zinc-300 px-3 py-2 bg-white">
                  <option value="restock">Restock (add)</option>
                  <option value="damage">Damaged / lost (deduct)</option>
                  <option value="adjustment">Count correction (+ or -)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Quantity (currently {stockModal.stock_quantity})</label>
                <input type="number" required step="1" min={movementType === "adjustment" ? undefined : 1} value={deltaQty} onChange={(e) => setDeltaQty(e.target.value)} className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Reason</label>
                <input required value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
              </div>
              {formError && <p role="alert" className="text-[#D71920] font-semibold">{formError}</p>}
              <button type="submit" className="w-full py-2.5 rounded-lg bg-zinc-900 text-white font-bold uppercase tracking-wider cursor-pointer">Apply Stock Change</button>
            </form>
          </div>
        </div>
      )}

      {tab === "vehicles" ? (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Showroom Vehicle Inventory & Valuation Report"
          subtitle="Current unit availability, specifications, and showroom valuation."
          requiredPermission="catalog:read"
          rows={vehicles}
          filePrefix="carpeso-vehicle-inventory"
          statusAccessor={(v) => v.status}
          statusOptions={["available", "reserved", "sold", "maintenance"]}
          categoryLabel="Category"
          categoryAccessor={(v) => v.category}
          categoryOptions={["car", "motorcycle"]}
          buildSummary={(items) => {
            const val = items.reduce((s, v) => s + Number(v.price || 0), 0);
            const avail = items.filter((v) => v.status === "available").length;
            return [
              { label: "Total Units", value: String(items.length) },
              { label: "Available Stock", value: String(avail) },
              { label: "Reserved / Sold", value: String(items.length - avail) },
              { label: "Inventory Value", value: `PHP ${val.toLocaleString()}` },
            ];
          }}
          columns={[
            { label: "SKU", value: (v) => v.sku },
            { label: "Category", value: (v) => v.category.toUpperCase() },
            { label: "Vehicle", value: (v) => `${v.year} ${v.brand} ${v.model}` },
            { label: "Transmission", value: (v) => v.specs?.transmission || "—" },
            { label: "Price (PHP)", value: (v) => Number(v.price).toLocaleString(), csvValue: (v) => v.price },
            { label: "Status", value: (v) => v.status.toUpperCase() },
          ]}
        />
      ) : (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Parts & Gear Inventory Valuation Report"
          subtitle="Warehouse stock counts, reorder thresholds, and retail stock valuation."
          requiredPermission="catalog:read"
          rows={parts}
          filePrefix="carpeso-parts-inventory"
          categoryLabel="Category"
          categoryAccessor={(p) => p.category}
          categoryOptions={[...new Set(parts.map((p) => p.category))]}
          buildSummary={(items) => {
            const units = items.reduce((s, p) => s + Number(p.stock_quantity || 0), 0);
            const val = items.reduce((s, p) => s + Number(p.price || 0) * Number(p.stock_quantity || 0), 0);
            const low = items.filter((p) => p.is_low_stock).length;
            return [
              { label: "Total SKUs", value: String(items.length) },
              { label: "Units On Hand", value: String(units) },
              { label: "Low-Stock Alerts", value: String(low) },
              { label: "Stock Valuation", value: `PHP ${val.toLocaleString()}` },
            ];
          }}
          columns={[
            { label: "SKU", value: (p) => p.sku },
            { label: "Part Name", value: (p) => p.name },
            { label: "Category", value: (p) => p.category },
            { label: "Unit Price (PHP)", value: (p) => Number(p.price).toLocaleString(), csvValue: (p) => p.price },
            { label: "On Hand", value: (p) => p.stock_quantity },
            {
              label: "Total Value (PHP)",
              value: (p) => (Number(p.price) * Number(p.stock_quantity)).toLocaleString(),
              csvValue: (p) => Number(p.price) * Number(p.stock_quantity),
            },
          ]}
        />
      )}
    </div>
  );
}
