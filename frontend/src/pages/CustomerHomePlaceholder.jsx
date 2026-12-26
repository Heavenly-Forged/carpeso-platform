import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, CheckCircle2, Gauge, Plus, ShieldCheck, Wrench } from "lucide-react";
import { apiRequest } from "../services/api";
import { useCart } from "../context/CartContext";

export function CustomerHomePlaceholder() {
  const { addItem, justAddedIds } = useCart();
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
    <div className="space-y-20 pb-20">
      {/* Hero Section */}
      <section className="relative bg-[#09090B] border-b border-white/10 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20 lg:py-28 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold uppercase tracking-widest text-[#D71920]">
              Performance Showroom & Motorsport Parts
            </div>
            <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight leading-[1.06]">
              Engineered Machines. <span className="text-[#D71920]">Precision</span> Hardware.
            </h1>
            <p className="text-sm sm:text-base text-zinc-400 max-w-xl leading-relaxed">
              Reserve inspected performance cars and motorcycles online, schedule private showroom
              test drives, order genuine OEM & track parts, and track every milestone to release.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/vehicles"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-white text-xs font-bold uppercase tracking-wider transition"
              >
                Explore Vehicles <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/parts"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#16161A] hover:bg-white/10 border border-white/15 text-white text-xs font-bold uppercase tracking-wider transition"
              >
                Parts & Riding Gear
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3.5 text-xs">
            <div className="rounded-xl bg-[#141418] border border-white/10 p-5 space-y-2">
              <ShieldCheck className="w-5 h-5 text-[#D71920]" />
              <div className="font-display font-bold text-sm">150-Point Certified</div>
              <p className="text-zinc-400 text-[11px] leading-relaxed">
                Every unit passes mechanical, compression, and chassis verification before listing.
              </p>
            </div>
            <div className="rounded-xl bg-[#141418] border border-white/10 p-5 space-y-2">
              <Gauge className="w-5 h-5 text-[#D71920]" />
              <div className="font-display font-bold text-sm">Instant Hold Lock</div>
              <p className="text-zinc-400 text-[11px] leading-relaxed">
                Lock your unit online and track LTO registration & PDI prep milestones live.
              </p>
            </div>
            <div className="rounded-xl bg-[#141418] border border-white/10 p-5 space-y-2">
              <Wrench className="w-5 h-5 text-[#D71920]" />
              <div className="font-display font-bold text-sm">OEM & Track Parts</div>
              <p className="text-zinc-400 text-[11px] leading-relaxed">
                Live warehouse inventory for brake systems, suspension, tires, and certified gear.
              </p>
            </div>
            <div className="rounded-xl bg-[#141418] border border-white/10 p-5 space-y-2">
              <CheckCircle2 className="w-5 h-5 text-[#D71920]" />
              <div className="font-display font-bold text-sm">Verified Receipts</div>
              <p className="text-zinc-400 text-[11px] leading-relaxed">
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
            <div className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              Showroom Lineup
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
              Featured Vehicles
            </h2>
          </div>
          <Link
            to="/vehicles"
            className="text-xs font-semibold text-zinc-400 hover:text-white flex items-center gap-1 transition"
          >
            View All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-zinc-400">
            Loading showroom vehicles...
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {vehicles.map((v) => (
              <Link
                key={v.id}
                to={`/vehicles/${v.id}`}
                className="group rounded-xl bg-[#141418] border border-white/10 hover:border-[#D71920]/70 transition overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/10] bg-black overflow-hidden relative">
                    {v.images[0] ? (
                      <img
                        src={v.images[0].image_url}
                        alt={`${v.brand} ${v.model}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                        No Image
                      </div>
                    )}
                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded bg-black/80 backdrop-blur-xs text-[10px] font-medium uppercase tracking-wider text-zinc-200">
                      {v.category}
                    </span>
                    <span
                      className={`absolute top-3 right-3 px-2.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                        v.status === "available"
                          ? "bg-emerald-600 text-white"
                          : "bg-amber-600 text-white"
                      }`}
                    >
                      {v.status}
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="text-xs text-zinc-400 font-mono">
                      {[v.year, v.specs?.transmission, v.specs?.fuel_type].filter(Boolean).join(" · ")}
                    </div>
                    <h3 className="font-display text-lg font-bold mt-1">
                      {v.brand} {v.model}
                    </h3>
                  </div>
                </div>
                <div className="px-5 py-4 border-t border-white/10 flex items-center justify-between">
                  <span className="text-sm font-mono font-bold text-white">
                    PHP {Number(v.price).toLocaleString()}
                  </span>
                  <span className="text-xs font-semibold text-[#D71920] group-hover:translate-x-0.5 transition">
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
            <div className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
              Performance & Gear
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
              In-Stock Parts & Accessories
            </h2>
          </div>
          <Link
            to="/parts"
            className="text-xs font-semibold text-zinc-400 hover:text-white flex items-center gap-1 transition"
          >
            Full Catalog <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {parts.map((p) => {
            const isJustAdded = Boolean(justAddedIds[p.id]);
            const outOfStock = p.stock_quantity <= 0;

            return (
              <div
                key={p.id}
                className="rounded-xl bg-[#141418] border border-white/10 hover:border-white/20 transition flex flex-col justify-between overflow-hidden"
              >
                <div>
                  <div className="aspect-[4/3] bg-black overflow-hidden relative">
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                        No Image
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded bg-black/80 backdrop-blur-xs text-[10px] font-medium uppercase tracking-wider text-zinc-200">
                      {p.category}
                    </span>
                  </div>
                  <div className="p-4">
                    <div className="text-[11px] font-mono text-zinc-500">{p.sku}</div>
                    <Link to={`/parts/${p.id}`} className="block text-sm font-semibold text-white mt-0.5 hover:text-[#ff4b52] transition">{p.name}</Link>
                  </div>
                </div>
                <div className="p-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                  <span className="text-sm font-mono font-bold text-white">
                    PHP {Number(p.price).toLocaleString()}
                  </span>
                  <button
                    type="button"
                    disabled={outOfStock || isJustAdded}
                    onClick={() => addItem(p, 1)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed ${
                      isJustAdded
                        ? "bg-emerald-600 text-white"
                        : "bg-[#D71920] hover:bg-[#b8141a] disabled:opacity-40 text-white"
                    }`}
                  >
                    {isJustAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Added
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" /> Add
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
