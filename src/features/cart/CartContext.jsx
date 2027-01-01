import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'hb-subscription-cart-v1';

const CartContext = createContext(null);

function loadInitialCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadInitialCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const addItem = useCallback((product, options = {}) => {
    if (!product?.id && !product?.slug) return;
    const key = `${product.id || product.slug}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry = {
      cartKey: key,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      quantityLabel: product.quantity_label,
      pricePaise: Number(product.price_paise || 0),
      servicePeriodDays: product.service_period_days || 26,
      deliveryWindow: options.deliveryWindow || product.delivery_window || 'MORNING',
      deliveryWindowLabel: options.deliveryWindowLabel || product.delivery_window_label || '',
      preferredStartDate: options.preferredStartDate || '',
    };
    setItems((prev) => [...prev, entry]);
  }, []);

  const updateItem = useCallback((cartKey, patch) => {
    setItems((prev) =>
      prev.map((item) => (item.cartKey === cartKey ? { ...item, ...patch } : item))
    );
  }, []);

  const removeItem = useCallback((cartKey) => {
    setItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalPaise = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.pricePaise || 0), 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      count: items.length,
      totalPaise,
      addItem,
      updateItem,
      removeItem,
      clearCart,
    }),
    [items, totalPaise, addItem, updateItem, removeItem, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
