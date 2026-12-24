import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { apiRequest } from "../services/api";
import { useCart } from "../context/CartContext";

const PART_CATEGORIES = [
  "",
  "Engine",
  "Brakes",
  "Suspension",
  "Tires & Wheels",
  "Gear & Helmets",
  "Electronics",
];

export function PartsCatalogPage() {
  const { addItem } = useCart();
  const [parts, setParts] = useState([]);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  async function fetchParts() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      if (search.trim()) params.set("search", search.trim());
      const data = await apiRequest(`/catalog/parts?${params.toString()}`);
      setParts(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchParts();
  }, [category]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <div className="text-xs font-bold uppercase tracking-widest text-[#D71920]">
          Performance & Maintenance
        </div>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight mt-1">
          Parts & Riding Gear
        </h1>
      </div>

      <div className="bg-[#1C1C1C] border border-white/10 p-4 flex flex-col lg:flex-row gap-4 justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchParts();
          }}
          className="flex gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#858585] absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search part name, SKU, or fitment..."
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

        <div className="flex flex-wrap gap-1.5 text-xs">
          {PART_CATEGORIES.map((cat) => (
            <button
              key={cat || "All"}
              onClick={() => setCategory(cat)}
              className={`px-3 py-2 uppercase tracking-wider border cursor-pointer ${
                category === cat
                  ? "bg-[#D71920] text-white border-[#D71920] font-bold"
                  : "bg-[#111111] text-[#858585] border-white/10"
              }`}
            >
              {cat || "All"}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs uppercase tracking-widest text-[#858585]">
          Loading Parts Catalog...
        </div>
      ) : parts.length === 0 ? (
        <div className="py-16 text-center bg-[#1C1C1C] border border-white/10 text-xs text-[#858585]">
          No parts found matching your criteria.
        </div>
      ) : (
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
                  <h2 className="text-sm font-bold text-white mt-0.5 leading-snug">{p.name}</h2>
                  {p.compatible_with && (
                    <p className="text-[11px] text-[#858585] mt-1.5">Fitment: {p.compatible_with}</p>
                  )}
                </div>
              </div>

              <div className="p-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold text-[#D71920]">
                    PHP {Number(p.price).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[#858585]">
                    {p.stock_quantity > 0 ? `${p.stock_quantity} in stock` : "Out of stock"}
                  </div>
                </div>
                <button
                  disabled={p.stock_quantity <= 0}
                  onClick={() => addItem(p, 1)}
                  className="inline-flex items-center gap-1 px-3 py-2 bg-[#D71920] hover:bg-[#b5141a] disabled:opacity-40 text-[11px] font-bold uppercase tracking-wider cursor-pointer disabled:cursor-not-allowed"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
