import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, Plus } from "lucide-react";
import { apiRequest } from "../services/api";
import { useCart } from "../context/CartContext";
import { peso } from "../utils/format";

export function PartDetailPage() {
  const { partId } = useParams();
  const { addItem, justAddedIds } = useCart();
  const [part, setPart] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest(`/catalog/parts/${partId}`).then(setPart).catch((err) => setError(err.message));
  }, [partId]);

  if (!part) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-sm text-zinc-400">
        {error || "Loading part..."}
        {error && <Link to="/parts" className="block mt-4 text-white underline">Back to Parts & Gear</Link>}
      </div>
    );
  }

  const canBuy = part.is_active && part.stock_quantity > 0;
  const justAdded = Boolean(justAddedIds[part.id]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <Link to="/parts" className="inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-white transition">
        <ArrowLeft className="w-4 h-4" /> Back to Parts & Gear
      </Link>
      <div className="grid lg:grid-cols-2 gap-8 items-start">
        <div className="aspect-[4/3] rounded-xl bg-black border border-white/10 overflow-hidden flex items-center justify-center text-xs text-zinc-500">
          {part.image_url ? <img src={part.image_url} alt={part.name} className="w-full h-full object-cover" /> : "No image"}
        </div>
        <div className="rounded-xl bg-[#141418] border border-white/10 p-6 space-y-4">
          <div className="text-xs text-zinc-400">{part.category} · <span className="font-mono">{part.sku}</span></div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{part.name}</h1>
          <div className="font-mono text-2xl font-bold">{peso(part.price)}</div>
          <div className={`text-xs font-semibold ${canBuy ? "text-emerald-400" : "text-amber-400"}`}>
            {!part.is_active ? "No longer offered" : canBuy ? `${part.stock_quantity} in stock` : "Out of stock"}
          </div>
          {part.compatible_with && (
            <div className="text-sm"><span className="text-zinc-400">Fits: </span>{part.compatible_with}</div>
          )}
          {part.description && <p className="text-sm text-zinc-300 leading-relaxed">{part.description}</p>}
          <button
            type="button"
            disabled={!canBuy || justAdded}
            onClick={() => addItem(part, 1)}
            className={`w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed ${
              justAdded ? "bg-emerald-600" : "bg-[#D71920] hover:bg-[#b8141a] disabled:opacity-40"
            }`}
          >
            {justAdded ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {justAdded ? "Added to cart" : "Add to cart"}
          </button>
        </div>
      </div>
    </div>
  );
}
