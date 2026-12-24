import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

export function CartDrawer() {
  const { items, drawerOpen, setDrawerOpen, updateQuantity, removeItem, clearCart, totalAmount } =
    useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [fulfillmentMethod, setFulfillmentMethod] = useState("pickup");
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [customerNotes, setCustomerNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!drawerOpen) return null;

  async function handleCheckout(e) {
    e.preventDefault();
    if (!user) {
      setDrawerOpen(false);
      navigate("/login");
      return;
    }
    if (user.user_type !== "customer") {
      setError("Please sign in with a customer account to complete checkout.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await apiRequest("/orders/my/checkout", {
        method: "POST",
        body: JSON.stringify({
          items: items.map((i) => ({ part_id: i.part_id, quantity: i.quantity })),
          fulfillment_method: fulfillmentMethod,
          shipping_address: fulfillmentMethod === "delivery" ? shippingAddress : null,
          payment_method: paymentMethod,
          customer_notes: customerNotes || null,
        }),
      });
      clearCart();
      setDrawerOpen(false);
      navigate("/my-bookings");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex justify-end">
      <div className="w-full max-w-md bg-[#1C1C1C] text-white border-l border-white/15 h-full flex flex-col">
        <div className="h-16 px-6 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 font-black uppercase tracking-wider text-sm">
            <ShoppingBag className="w-4 h-4 text-[#D71920]" />
            Parts Cart ({items.length})
          </div>
          <button onClick={() => setDrawerOpen(false)} className="cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3 bg-[#D71920]/20 border border-[#D71920] text-xs text-white">
              {error}
            </div>
          )}

          {items.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#858585]">
              Your parts cart is empty. Browse Parts & Gear to add items.
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.part_id}
                    className="bg-[#111111] border border-white/10 p-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10px] text-[#858585]">{item.sku}</div>
                      <div className="font-bold truncate">{item.name}</div>
                      <div className="text-[#D71920] font-bold mt-0.5">
                        PHP {(item.price * item.quantity).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.part_id, item.quantity - 1)}
                        className="w-6 h-6 bg-[#1C1C1C] border border-white/15 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center font-mono">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.part_id, item.quantity + 1)}
                        className="w-6 h-6 bg-[#1C1C1C] border border-white/15 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.part_id)}
                        className="ml-1 text-[#858585] hover:text-[#D71920] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleCheckout} className="space-y-3.5 pt-4 border-t border-white/10 text-xs">
                <div>
                  <label className="block uppercase tracking-wider text-[#858585] mb-1">
                    Fulfillment Method
                  </label>
                  <select
                    value={fulfillmentMethod}
                    onChange={(e) => setFulfillmentMethod(e.target.value)}
                    className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                  >
                    <option value="pickup">Showroom Pickup (Quezon City)</option>
                    <option value="delivery">Courier Delivery</option>
                  </select>
                </div>

                {fulfillmentMethod === "delivery" && (
                  <div>
                    <label className="block uppercase tracking-wider text-[#858585] mb-1">
                      Delivery Address *
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Complete street, barangay, and city..."
                      className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                    />
                  </div>
                )}

                <div>
                  <label className="block uppercase tracking-wider text-[#858585] mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="gcash">GCash / E-Wallet</option>
                    <option value="cash">Cash on Pickup</option>
                  </select>
                </div>

                <div>
                  <label className="block uppercase tracking-wider text-[#858585] mb-1">
                    Order Notes (Optional)
                  </label>
                  <input
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    placeholder="Vehicle model/year or sizing notes..."
                    className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                  />
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-sm font-black">
                  <span>TOTAL</span>
                  <span className="text-[#D71920]">PHP {totalAmount.toLocaleString()}</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 bg-[#D71920] hover:bg-[#b5141a] font-bold uppercase tracking-widest cursor-pointer"
                >
                  {submitting ? "Placing Order..." : user ? "Submit Order" : "Sign In to Checkout"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
