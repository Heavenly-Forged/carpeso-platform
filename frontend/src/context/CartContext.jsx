import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useToast } from "./ToastContext";

const CartContext = createContext(null);
const STORAGE_KEY = "carpeso_parts_cart";

export function CartProvider({ children }) {
  const toastCtx = useToast();
  const [items, setItems] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [justAddedIds, setJustAddedIds] = useState({});

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = useCallback(
    (part, qty = 1) => {
      if (!part || part.stock_quantity <= 0) return;

      setJustAddedIds((prev) => {
        if (prev[part.id]) return prev;
        return { ...prev, [part.id]: true };
      });

      setTimeout(() => {
        setJustAddedIds((prev) => {
          const next = { ...prev };
          delete next[part.id];
          return next;
        });
      }, 1100);

      const inCart = items.find((i) => i.part_id === part.id)?.quantity || 0;
      const added = Math.min(inCart + qty, part.stock_quantity) - inCart;
      const nextTotalCount = items.reduce((sum, i) => sum + i.quantity, 0) + added;
      setItems((prev) => {
        const existing = prev.find((i) => i.part_id === part.id);
        let updated;
        if (existing) {
          const nextQty = Math.min(existing.quantity + qty, part.stock_quantity);
          updated = prev.map((i) => (i.part_id === part.id ? { ...i, quantity: nextQty } : i));
        } else {
          updated = [
            ...prev,
            {
              part_id: part.id,
              sku: part.sku,
              name: part.name,
              price: Number(part.price),
              image_url: part.image_url,
              stock_quantity: part.stock_quantity,
              quantity: Math.min(qty, part.stock_quantity),
            },
          ];
        }
        return updated;
      });

      if (toastCtx?.showToast) {
        toastCtx.showToast({
          title: added > 0 ? "Added to Cart" : "All available stock is already in your cart",
          description: `${part.name} · ${nextTotalCount} ${nextTotalCount === 1 ? "item" : "items"} in cart`,
          actionLabel: "View Cart",
          onAction: () => setDrawerOpen(true),
        });
      }
    },
    [toastCtx, items]
  );

  function updateQty(partId, qty) {
    if (qty <= 0) {
      removeItem(partId);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.part_id === partId ? { ...i, quantity: Math.min(qty, i.stock_quantity) } : i
      )
    );
  }

  function removeItem(partId) {
    setItems((prev) => prev.filter((i) => i.part_id !== partId));
  }

  function clearCart() {
    setItems([]);
  }

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalAmount = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        updateQty,
        removeItem,
        clearCart,
        totalCount,
        totalAmount,
        drawerOpen,
        setDrawerOpen,
        justAddedIds,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
