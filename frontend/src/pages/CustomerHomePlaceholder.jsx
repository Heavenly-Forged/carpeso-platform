import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Gauge, Plus, ShieldCheck, Wrench } from "lucide-react";
import { apiRequest } from "../services/api";
import { useCart } from "../context/CartContext";

export function CustomerHomePlaceholder() {
  const { addItem } = useCart();
  const [vehicles, setVehicles] = useState([]);
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadShowroom() {
      try {
        const [vData, pData] = await Promise.all([
          apiRequest("/catalog/vehicles").catch(() => []),
          apiRequest("/catalog/parts").catch(() => []),
        ]);
        setVehicles(vData.slice(0, 3));
        setParts(pData.slice(0, 4));
      } finally {
        setLoading(false);
      }
    }
    loadShowroom();
  }, []);

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Banner */}
      <section className="relative bg-[#0B0B0B] border-b border-white/10 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 lg:py-28 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#1C1C1C] border border-white/10 text-[11px] font-bold uppercase tracking-widest text-[#D71920]">
              Company-Exclusive Automotive & Motorsport Hub
            </div>
            <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tight leading-[1.05]">
              Engineered Machines. <span className="text-[#D71920]">Precision</span> Parts.
            </h1>
            <p className="text-sm sm:text-base text-[#858585] max-w-xl leading-relaxed">
              Reserve inspected performance cars and motorcycles online, schedule private showroom
              test drives, order genuine OEM & racing hardware, and track every milestone to release.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/vehicles"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#D71920] hover:bg-[#b5141a] text-white text-xs font-bold uppercase tracking-widest transition"
              >
                Explore Vehicles <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/parts"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#1C1C1C] hover:bg-white/10 border border-white/15 text-white text-xs font-bold uppercase tracking-widest transition"
              >
                Parts & Riding Gear
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-xs">
            <div className="bg-[#1C1C1C] border border-white/10 p-5 space-y-2">
              <ShieldCheck className="w-5 h-5 text-[#D71920]" />
              <div className="font-black uppercase tracking-wider">150-Point Certified</div>
              <p className="text-[#858585] text-[11px] leading-relaxed">
                Every vehicle passes mechanical, compression, and chassis verification prior to listing.
              </p>
            </div>
            <div className="bg-[#1C1C1C] border border-white/10 p-5 space-y-2">
              <Gauge className="w-5 h-5 text-[#D71920]" />
              <div className="font-black uppercase tracking-wider">Instant Hold Lock</div>
              <p className="text-[#858585] text-[11px] leading-relaxed">
                Lock your preferred unit online and track LTO registration & PDI prep in real time.
              </p>
            </div>
            <div className="bg-[#1C1C1C] border border-white/10 p-5 space-y-2">
              <Wrench className="w-5 h-5 text-[#D71920]" />
              <div className="font-black uppercase tracking-wider">OEM & Track Parts</div>
              <p className="text-[#858585] text-[11px] leading-relaxed">
                Live warehouse stock for brake systems, suspension, tires, and certified riding gear.
              </p>
            </div>
            <div className="bg-[#1C1C1C] border border-white/10 p-5 space-y-2">
              <CheckCircle2 className="w-5 h-5 text-[#D71920]" />
              <div className="font-black uppercase tracking-wider">Verified Receipts</div>
              <p className="text-[#858585] text-[11px] leading-relaxed">
                Submit transfer proofs in your garage and receive official VAT-itemized invoices.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Showroom Vehicles */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#D71920]">
              Showroom Lineup
            </div>
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight mt-1">
              Featured Vehicles
            </h2>
          </div>
          <Link
            to="/vehicles"
            className="text-xs font-bold uppercase tracking-widest text-[#858585] hover:text-white flex items-center gap-1"
          >
            View All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs uppercase tracking-widest text-[#858585]">
            Loading showroom vehicles...
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            {vehicles.map((v) => (
              <Link
                key={v.id}
                to={`/vehicles/${v.id}`}
                className="group bg-[#1C1C1C] border border-white/10 hover:border-[#D71920] transition overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/10] bg-black overflow-hidden relative">
                    {v.primary_image_url ? (
                      <img
                        src={v.primary_image_url}
                        alt={`${v.brand} ${v.model}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-[#858585]">
                        No Image
                      </div>
                    )}
                    <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#111111]/90 text-[10px] font-bold uppercase tracking-widest">
                      {v.category}
                    </span>
                    <span
                      className={`absolute top-3 right-3 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest ${
                        v.status === "available"
                          ? "bg-emerald-600 text-white"
                          : "bg-amber-600 text-white"
                      }`}
                    >
                      {v.status}
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="text-xs text-[#858585] font-mono">
                      {v.year} · {v.transmission} · {v.fuel_type}
                    </div>
                    <h3 className="text-lg font-black uppercase mt-1">
                      {v.brand} {v.model}
                    </h3>
                  </div>
                </div>
                <div className="px-5 py-4 border-t border-white/10 flex items-center justify-between">
                  <span className="text-base font-black text-[#D71920]">
                    PHP {Number(v.price).toLocaleString()}
                  </span>
                  <span className="text-[11px] uppercase tracking-wider text-white font-bold">
                    Inspect →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Parts & Gear */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#D71920]">
              Performance & Gear
            </div>
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight mt-1">
              In-Stock Parts & Accessories
            </h2>
          </div>
          <Link
            to="/parts"
            className="text-xs font-bold uppercase tracking-widest text-[#858585] hover:text-white flex items-center gap-1"
          >
            Full Catalog <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {parts.map((p) => (
            <div
              key={p.id}
              className="bg-[#1C1C1C] border border-white/10 flex flex-col justify-between overflow-hidden"
            >
              <div>
                <div className="aspect-[4/3] bg-black overflow-hidden relative">
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#858585]">
                      No Image
                    </div>
                  )}
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-[#111111]/90 text-[10px] uppercase tracking-wider">
                    {p.category}
                  </span>
                </div>
                <div className="p-4">
                  <div className="text-[10px] font-mono text-[#858585]">{p.sku}</div>
                  <h3 className="text-sm font-bold text-white mt-0.5">{p.name}</h3>
                </div>
              </div>
              <div className="p-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-[#D71920]">
                  PHP {Number(p.price).toLocaleString()}
                </span>
                <button
                  disabled={p.stock_quantity <= 0}
                  onClick={() => addItem(p, 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#D71920] hover:bg-[#b5141a] disabled:opacity-40 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
