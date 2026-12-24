import { createContext, useContext, useEffect, useState } from "react";

const CartContext = createContext(null);
const STORAGE_KEY = "carpeso_parts_cart";

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  function addItem(part, qty = 1) {
    setItems((prev) => {
      const existing = prev.find((i) => i.part_id === part.id);
      if (existing) {
        const nextQty = Math.min(existing.quantity + qty, part.stock_quantity);
        return prev.map((i) => (i.part_id === part.id ? { ...i, quantity: nextQty } : i));
      }
      return [
        ...prev,
        {
          part_id: part.id,
          sku: part.sku,
          name: part.name,
          price: Number(part.price),
          image_url: part.image_url,
          max_stock: part.stock_quantity,
          quantity: Math.min(qty, part.stock_quantity),
        },
      ];
    });
    setDrawerOpen(true);
  }

  function updateQuantity(partId, quantity) {
    if (quantity <= 0) {
      removeItem(partId);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.part_id === partId ? { ...i, quantity: Math.min(quantity, i.max_stock) } : i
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
        drawerOpen,
        setDrawerOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        totalCount,
        totalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
