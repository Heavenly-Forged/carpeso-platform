import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, CheckCircle2, ShieldAlert } from "lucide-react";
import { apiRequest } from "../services/api";

export function VehicleDetailPage() {
  const { vehicleId } = useParams();
  const [vehicle, setVehicle] = useState(null);
  const [activeImage, setActiveImage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    apiRequest(`/catalog/vehicles/${vehicleId}`)
      .then((data) => {
        setVehicle(data);
        setActiveImage(data.images[0]?.image_url || "");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [vehicleId]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-xs uppercase tracking-widest text-[#858585]">
        Loading Vehicle Dossier...
      </div>
    );
  }

  if (error || !vehicle) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-xs text-[#D71920]">
        {error || "Vehicle not found."}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <Link
        to="/vehicles"
        className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-[#858585] hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Showroom
      </Link>

      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-[16/10] bg-[#1C1C1C] border border-white/10 overflow-hidden">
            {activeImage ? (
              <img
                src={activeImage}
                alt={`${vehicle.brand} ${vehicle.model}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-[#858585]">
                No Image Available
              </div>
            )}
          </div>

          {vehicle.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {vehicle.images.map((img) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImage(img.image_url)}
                  className={`w-24 h-16 border overflow-hidden shrink-0 cursor-pointer ${
                    activeImage === img.image_url ? "border-[#D71920]" : "border-white/15 opacity-70"
                  }`}
                >
                  <img src={img.image_url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#1C1C1C] border border-white/10 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between text-xs uppercase tracking-widest text-[#858585]">
              <span>
                {vehicle.year} · {vehicle.category} ·{" "}
                {vehicle.condition === "brand_new" ? "Brand New" : "Certified Second-Hand"}
              </span>
              <span className="font-mono">{vehicle.sku}</span>
            </div>

            <h1 className="text-3xl font-black uppercase tracking-tight mt-2">
              {vehicle.brand} {vehicle.model}
            </h1>

            <div className="mt-4 text-2xl font-black text-[#D71920]">
              PHP {Number(vehicle.price).toLocaleString()}
            </div>

            <div className="mt-3 inline-flex items-center gap-1.5 text-xs uppercase tracking-wider">
              {vehicle.status === "available" ? (
                <span className="text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Available for Reservation
                </span>
              ) : (
                <span className="text-amber-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" /> Currently {vehicle.status}
                </span>
              )}
            </div>

            {vehicle.description && (
              <p className="mt-5 text-xs text-[#858585] leading-relaxed">{vehicle.description}</p>
            )}

            {Object.keys(vehicle.specs || {}).length > 0 && (
              <div className="mt-6 pt-5 border-t border-white/10">
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#858585] mb-3">
                  Technical Specifications
                </h3>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  {Object.entries(vehicle.specs).map(([k, val]) => (
                    <div key={k} className="bg-[#111111] p-2.5 border border-white/5">
                      <dt className="text-[10px] uppercase tracking-wider text-[#858585]">
                        {k.replace("_", " ")}
                      </dt>
                      <dd className="font-semibold text-white mt-0.5">{String(val)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <button
              disabled
              className="w-full py-3.5 bg-[#D71920]/70 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 cursor-not-allowed"
            >
              <Calendar className="w-4 h-4" />
              Reserve / Book Test Drive (Phase 4)
            </button>
            <p className="text-[11px] text-center text-[#858585]">
              Online reservations and viewing appointments unlock in Phase 4.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
