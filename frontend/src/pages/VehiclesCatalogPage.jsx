import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { apiRequest } from "../services/api";

export function VehiclesCatalogPage() {
  const [vehicles, setVehicles] = useState([]);
  const [category, setCategory] = useState("");
  const [condition, setCondition] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function fetchVehicles() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      if (condition) params.set("condition", condition);
      if (search.trim()) params.set("search", search.trim());
      const data = await apiRequest(`/catalog/vehicles?${params.toString()}`);
      setVehicles(data);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchVehicles();
  }, [category, condition]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div>
        <div className="text-xs font-bold uppercase tracking-widest text-[#D71920]">Showroom</div>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight mt-1">
          Cars & Motorcycles
        </h1>
      </div>

      <div className="bg-[#1C1C1C] border border-white/10 p-4 flex flex-col lg:flex-row gap-4 justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchVehicles();
          }}
          className="flex gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#858585] absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brand, model, or SKU..."
              className="w-full pl-9 pr-3 py-2 bg-[#111111] border border-white/15 text-xs text-white focus:outline-none focus:border-[#D71920]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-[#D71920] text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { label: "All Types", val: "" },
            { label: "Cars", val: "car" },
            { label: "Motorcycles", val: "motorcycle" },
          ].map((item) => (
            <button
              key={item.label}
              onClick={() => setCategory(item.val)}
              className={`px-3 py-2 uppercase tracking-wider border cursor-pointer ${
                category === item.val
                  ? "bg-white text-[#111111] border-white font-bold"
                  : "bg-[#111111] text-[#858585] border-white/10"
              }`}
            >
              {item.label}
            </button>
          ))}

          {[
            { label: "All Conditions", val: "" },
            { label: "Brand New", val: "brand_new" },
            { label: "Second-Hand", val: "second_hand" },
          ].map((item) => (
            <button
              key={item.label}
              onClick={() => setCondition(item.val)}
              className={`px-3 py-2 uppercase tracking-wider border cursor-pointer ${
                condition === item.val
                  ? "bg-[#D71920] text-white border-[#D71920] font-bold"
                  : "bg-[#111111] text-[#858585] border-white/10"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs uppercase tracking-widest text-[#858585]">
          Loading Showroom Inventory...
        </div>
      ) : error ? (
        <div role="alert" className="py-16 px-6 text-center bg-[#1C1C1C] border border-white/10 text-xs text-zinc-300">
          {error}
          <button type="button" onClick={fetchVehicles} className="block mx-auto mt-3 underline cursor-pointer">
            Try again
          </button>
        </div>
      ) : vehicles.length === 0 ? (
        <div className="py-16 text-center bg-[#1C1C1C] border border-white/10 text-xs text-[#858585]">
          No vehicles match your selected filters.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {vehicles.map((v) => {
            const primaryImg = v.images[0]?.image_url;
            return (
              <Link
                key={v.id}
                to={`/vehicles/${v.id}`}
                className="group bg-[#1C1C1C] border border-white/10 hover:border-[#D71920] transition overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] bg-black relative overflow-hidden">
                  {primaryImg ? (
                    <img
                      src={primaryImg}
                      alt={`${v.brand} ${v.model}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#858585]">
                      No Image
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    <span className="px-2.5 py-1 bg-[#111111]/90 text-[10px] font-bold uppercase tracking-widest">
                      {v.condition === "brand_new" ? "Brand New" : "Second-Hand"}
                    </span>
                    {v.status === "reserved" && (
                      <span className="px-2.5 py-1 bg-amber-500 text-black text-[10px] font-bold uppercase tracking-widest">
                        Reserved
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between text-[11px] uppercase tracking-widest text-[#858585]">
                      <span>
                        {v.year} · {v.category}
                      </span>
                      <span className="font-mono">{v.sku}</span>
                    </div>
                    <h2 className="text-lg font-black uppercase tracking-tight mt-1">
                      {v.brand} {v.model}
                    </h2>
                    {v.specs?.transmission && (
                      <p className="text-xs text-[#858585] mt-2">
                        {v.specs.engine} · {v.specs.transmission}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between">
                    <span className="text-lg font-extrabold text-[#D71920]">
                      PHP {Number(v.price).toLocaleString()}
                    </span>
                    <span className="text-[11px] uppercase tracking-widest text-white group-hover:text-[#D71920]">
                      View Specs →
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
