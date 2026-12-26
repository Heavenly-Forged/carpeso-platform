import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

export function CartDrawer() {
  const { items, updateQty, removeItem, clearCart, totalAmount, totalCount, drawerOpen, setDrawerOpen } =
    useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast, dismissToast } = useToast();

  const [fulfillment, setFulfillment] = useState("pickup");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  // null until edited, so the address saved in the profile is offered first
  const [editedAddress, setShippingAddress] = useState(null);
  const shippingAddress = editedAddress ?? [user?.address, user?.city].filter(Boolean).join(", ");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // The "Added to Cart" toast would sit on top of the total and the checkout button
  useEffect(() => {
    if (drawerOpen) dismissToast();
  }, [drawerOpen, dismissToast]);

  if (!drawerOpen) return null;

  async function handleCheckout(e) {
    e.preventDefault();
    if (!user) {
      setDrawerOpen(false);
      navigate("/login", { state: { from: "/parts" } });
      return;
    }
    if (user.user_type !== "customer") {
      setError("Please sign in with a customer account to place parts orders.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const order = await apiRequest("/orders/my/checkout", {
        method: "POST",
        body: JSON.stringify({
          items: items.map((i) => ({ part_id: i.part_id, quantity: i.quantity })),
          fulfillment_method: fulfillment,
          shipping_address: fulfillment === "delivery" ? shippingAddress.trim() : null,
          payment_method: paymentMethod,
          customer_notes: notes.trim() || null,
        }),
      });
      clearCart();
      setShippingAddress(null);
      setNotes("");
      setDrawerOpen(false);
      showToast({ title: "Order placed", description: order.order_number });
      navigate(`/my-bookings?tab=orders${paymentMethod === "cash" ? "" : `&pay=part_order:${order.id}`}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex justify-end animate-fade-in">
      <div className="w-full max-w-md animate-slide-right bg-[#131317] text-white h-full border-l border-white/10 flex flex-col">
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-[#D71920]" />
            <h2 className="font-display text-sm font-bold tracking-tight">
              Your Cart ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/5 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {items.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <p className="text-xs text-zinc-400">Your parts cart is currently empty.</p>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate("/parts");
                }}
                className="px-4 py-2 rounded-md bg-white/5 hover:bg-white/10 text-xs font-medium text-white transition cursor-pointer"
              >
                Browse Parts & Gear
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.part_id}
                className="p-3.5 rounded-lg bg-[#1A1A20] border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-mono text-zinc-400">{item.sku}</div>
                  <div className="text-xs font-semibold truncate mt-0.5">{item.name}</div>
                  <div className="text-xs text-[#D71920] font-mono font-semibold mt-1">
                    PHP {(item.price * item.quantity).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateQty(item.part_id, item.quantity - 1)}
                    className="w-7 h-7 rounded bg-black/50 hover:bg-white/10 border border-white/10 flex items-center justify-center transition cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-7 text-center text-xs font-mono font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    disabled={item.quantity >= item.stock_quantity}
                    onClick={() => updateQty(item.part_id, item.quantity + 1)}
                    className="w-7 h-7 rounded bg-black/50 hover:bg-white/10 disabled:opacity-40 border border-white/10 flex items-center justify-center transition cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.part_id)}
                    aria-label="Remove item"
                    className="ml-1 p-1.5 text-zinc-500 hover:text-[#D71920] transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <form onSubmit={handleCheckout} className="p-5 border-t border-white/10 space-y-3 bg-[#0F0F12]">
            {error && (
              <div className="p-2.5 rounded bg-[#D71920]/20 border border-[#D71920]/50 text-[11px] text-red-200">
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-[11px] font-medium text-zinc-400">
                Fulfilment
                <select
                  value={fulfillment}
                  onChange={(e) => setFulfillment(e.target.value)}
                  className="mt-1 w-full rounded-md bg-[#1A1A20] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D71920]"
                >
                  <option value="pickup">Showroom pickup</option>
                  <option value="delivery">Delivery</option>
                </select>
              </label>
              <label className="block text-[11px] font-medium text-zinc-400">
                Payment method
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="mt-1 w-full rounded-md bg-[#1A1A20] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D71920]"
                >
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="gcash">GCash</option>
                  <option value="cash">Cash at showroom</option>
                </select>
              </label>
            </div>

            <div hidden={fulfillment !== "delivery"}>
              <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                Delivery address
              </label>
              <input
                required={fulfillment === "delivery"}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Street, Barangay, City"
                className="w-full rounded-md bg-[#1A1A20] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                Order Notes (optional)
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Fitment notes or pickup preference"
                className="w-full rounded-md bg-[#1A1A20] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920]"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-zinc-400">Estimated Total</span>
              <span className="text-lg font-mono font-bold text-white">
                PHP {totalAmount.toLocaleString()}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-[#D71920] hover:bg-[#b8141a] disabled:opacity-60 text-xs font-bold uppercase tracking-wider text-white transition cursor-pointer"
            >
              {submitting ? "Placing Order..." : user ? "Confirm Parts Order" : "Sign In to Checkout"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
