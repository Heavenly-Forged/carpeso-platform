import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Calendar, ShieldCheck, Wrench } from "lucide-react";
import { apiRequest } from "../services/api";

export function CustomerHomePlaceholder() {
  const [featured, setFeatured] = useState([]);

  useEffect(() => {
    apiRequest("/catalog/vehicles")
      .then((data) => setFeatured(data.slice(0, 3)))
      .catch(() => setFeatured([]));
  }, []);

  return (
    <div>
      <section className="relative bg-gradient-to-br from-[#111111] via-[#1C1C1C] to-[#111111] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#D71920]/15 border border-[#D71920]/40 text-[#D71920] text-[11px] font-bold uppercase tracking-widest mb-6">
            Company-Exclusive Automotive Showroom
          </div>
          <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tight leading-[1.05] max-w-3xl">
            Drive Your <span className="text-[#D71920]">Next Machine.</span>
          </h1>
          <p className="mt-5 text-sm sm:text-base text-[#858585] max-w-xl leading-relaxed">
            Brand-new and certified second-hand cars, performance motorcycles, and genuine parts—backed by transparent purchase tracking from reservation to release.
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              to="/vehicles"
              className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#D71920] hover:bg-[#b5141a] text-xs font-bold uppercase tracking-widest transition"
            >
              Explore Showroom
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/parts"
              className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#1C1C1C] hover:bg-white/10 border border-white/15 text-xs font-bold uppercase tracking-widest transition"
            >
              Browse Parts & Gear
            </Link>
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-white/10">
          <div className="flex items-end justify-between mb-8">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#D71920]">
                In Stock Now
              </div>
              <h2 className="text-2xl font-black uppercase tracking-tight mt-1">
                Featured Showroom Units
              </h2>
            </div>
            <Link
              to="/vehicles"
              className="text-xs uppercase tracking-widest text-[#858585] hover:text-white flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {featured.map((v) => {
              const img = v.images[0]?.image_url;
              return (
                <Link
                  key={v.id}
                  to={`/vehicles/${v.id}`}
                  className="group bg-[#1C1C1C] border border-white/10 hover:border-[#D71920] transition overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] bg-black overflow-hidden relative">
                    {img && (
                      <img
                        src={img}
                        alt={`${v.brand} ${v.model}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    )}
                    <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#111111]/90 text-[10px] font-bold uppercase tracking-widest">
                      {v.condition === "brand_new" ? "Brand New" : "Second-Hand"}
                    </span>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] uppercase tracking-widest text-[#858585]">
                        {v.year} · {v.category}
                      </div>
                      <h3 className="text-lg font-black uppercase tracking-tight mt-0.5">
                        {v.brand} {v.model}
                      </h3>
                    </div>
                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
                      <span className="text-base font-extrabold text-[#D71920]">
                        PHP {Number(v.price).toLocaleString()}
                      </span>
                      <span className="text-[11px] uppercase tracking-wider text-[#858585] group-hover:text-white">
                        Inspect →
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid md:grid-cols-3 gap-6">
        <div className="bg-[#1C1C1C] border border-white/10 p-6">
          <ShieldCheck className="w-6 h-6 text-[#D71920] mb-4" />
          <h3 className="text-sm font-bold uppercase tracking-wider mb-2">Direct Company Inventory</h3>
          <p className="text-xs text-[#858585] leading-relaxed">
            Every car, motorcycle, and part is verified, priced, and fulfilled directly by CARPESO.
          </p>
        </div>
        <div className="bg-[#1C1C1C] border border-white/10 p-6">
          <Calendar className="w-6 h-6 text-[#D71920] mb-4" />
          <h3 className="text-sm font-bold uppercase tracking-wider mb-2">Reservations & Test Drives</h3>
          <p className="text-xs text-[#858585] leading-relaxed">
            Lock your chosen unit online and coordinate viewing or test-drive schedules with our Sales team.
          </p>
        </div>
        <div className="bg-[#1C1C1C] border border-white/10 p-6">
          <Wrench className="w-6 h-6 text-[#D71920] mb-4" />
          <h3 className="text-sm font-bold uppercase tracking-wider mb-2">Live Purchase Progress</h3>
          <p className="text-xs text-[#858585] leading-relaxed">
            Follow payment verification, documentation, vehicle preparation, and release stages in real time.
          </p>
        </div>
      </section>
    </div>
  );
}
