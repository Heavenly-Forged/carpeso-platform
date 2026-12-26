import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Plus, Search, ShoppingBag } from "lucide-react";
import { apiRequest } from "../services/api";
import { useCart } from "../context/CartContext";

export function PartsCatalogPage() {
  const { addItem, justAddedIds, setDrawerOpen, totalCount } = useCart();
  const [parts, setParts] = useState([]);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/catalog/parts")
      .then(setParts)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  // The full list is already loaded, so filtering here is instant and always offers real categories
  const categories = [...new Set(parts.map((p) => p.category))].sort();
  const term = search.trim().toLowerCase();
  const visibleParts = parts.filter(
    (p) =>
      (!category || p.category === category) &&
      (!term || [p.name, p.sku, p.compatible_with].some((v) => v?.toLowerCase().includes(term)))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-[#D71920]">
            Performance & Riding Gear
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mt-1">
            Parts & Accessories
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Genuine OEM components, track hardware, and certified gear ready for pickup or delivery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="relative flex-1 min-w-48">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search part name or SKU..."
              className="w-full rounded-lg bg-[#16161A] border border-white/10 pl-9 pr-3.5 py-2 text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920]"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg bg-[#16161A] border border-white/10 px-3.5 py-2 text-white focus:outline-none focus:border-[#D71920]"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {totalCount > 0 && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#16161A] hover:border-[#D71920] border border-white/15 font-semibold text-white transition cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#D71920]" />
              Cart ({totalCount})
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-xs text-zinc-400">
          Loading parts inventory...
        </div>
      ) : visibleParts.length === 0 ? (
        <div className="py-20 text-center rounded-xl bg-[#141418] border border-white/10 text-xs text-zinc-400">
          {error || "No parts match your current filter."}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {visibleParts.map((p) => {
            const isJustAdded = Boolean(justAddedIds[p.id]);
            const outOfStock = p.stock_quantity <= 0;

            return (
              <div
                key={p.id}
                className="rounded-xl bg-[#141418] border border-white/10 hover:border-white/20 transition flex flex-col justify-between overflow-hidden"
              >
                <div>
                  <Link to={`/parts/${p.id}`} className="block aspect-[4/3] bg-black overflow-hidden relative">
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                        No Image
                      </div>
                    )}
                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded bg-black/80 backdrop-blur-xs text-[10px] font-medium uppercase tracking-wider text-zinc-200">
                      {p.category}
                    </span>
                  </Link>

                  <div className="p-4">
                    <div className="text-[11px] font-mono text-zinc-500">{p.sku}</div>
                    <h2 className="text-sm font-semibold text-white mt-0.5 leading-snug">
                      <Link to={`/parts/${p.id}`} className="hover:text-[#ff4b52] transition">{p.name}</Link>
                    </h2>
                    <p className="text-xs text-zinc-400 mt-1.5 line-clamp-2 leading-relaxed">
                      {p.description}
                    </p>
                  </div>
                </div>

                <div className="p-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-mono font-bold text-white">
                      PHP {Number(p.price).toLocaleString()}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {outOfStock ? "Out of stock" : `${p.stock_quantity} in stock`}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock || isJustAdded}
                    onClick={() => addItem(p, 1)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed ${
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
      )}
    </div>
  );
}
