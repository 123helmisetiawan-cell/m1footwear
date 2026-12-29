"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { CartSummaryDTO } from "@/modules/cart/service";

const EMPTY_CART: CartSummaryDTO = {
  cartId: null,
  items: [],
  totalQuantity: 0,
  subtotalIdr: 0,
  discountIdr: 0,
  totalIdr: 0,
  totalWeightGrams: 0,
};

interface CartActionResponse {
  ok: boolean;
  message?: string;
  code?: string;
}

interface CartContextValue {
  cart: CartSummaryDTO;
  loading: boolean;
  dbUnavailable: boolean;
  pulse: boolean;
  refresh: () => Promise<void>;
  addItem: (variantId: string, quantity?: number) => Promise<CartActionResponse>;
  updateQty: (itemId: string, quantity: number) => Promise<CartActionResponse>;
  removeItem: (itemId: string) => Promise<CartActionResponse>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartSummaryDTO>(EMPTY_CART);
  const [loading, setLoading] = useState(false);
  const [dbUnavailable, setDbUnavailable] = useState(false);
  const [pulse, setPulse] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.status === 503) {
        setDbUnavailable(true);
        setCart(EMPTY_CART);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { cart?: CartSummaryDTO };
      setDbUnavailable(false);
      setCart(data.cart ?? EMPTY_CART);
    } catch {
      // Abaikan gangguan sementara
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch("/api/cart", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.status === 503) {
          setDbUnavailable(true);
          setCart(EMPTY_CART);
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { cart?: CartSummaryDTO };
        setDbUnavailable(false);
        setCart(data.cart ?? EMPTY_CART);
      } catch {
        // Abaikan abort atau gangguan awal
      }
    })();
    return () => controller.abort();
  }, []);

  const triggerPulse = useCallback(() => {
    setPulse(true);
    window.setTimeout(() => setPulse(false), 550);
  }, []);

  const addItem = useCallback(
    async (variantId: string, quantity = 1): Promise<CartActionResponse> => {
      try {
        const res = await fetch("/api/cart/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variantId, quantity }),
        });
        const data = (await res.json()) as {
          cart?: CartSummaryDTO;
          error?: string;
          code?: string;
        };

        if (res.status === 503) {
          setDbUnavailable(true);
          return {
            ok: false,
            code: data.code,
            message: data.error ?? "Database belum dikonfigurasi.",
          };
        }

        if (!res.ok) {
          return {
            ok: false,
            code: data.code,
            message: data.error ?? "Gagal menambahkan ke keranjang.",
          };
        }

        if (data.cart) {
          setCart(data.cart);
          setDbUnavailable(false);
          triggerPulse();
        }
        return { ok: true, message: "Berhasil ditambahkan ke keranjang." };
      } catch {
        return { ok: false, message: "Gangguan jaringan saat menambah item." };
      }
    },
    [triggerPulse]
  );

  const updateQty = useCallback(
    async (itemId: string, quantity: number): Promise<CartActionResponse> => {
      try {
        const res = await fetch(`/api/cart/items/${encodeURIComponent(itemId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity }),
        });
        const data = (await res.json()) as {
          cart?: CartSummaryDTO;
          error?: string;
          code?: string;
        };
        if (!res.ok) {
          return {
            ok: false,
            code: data.code,
            message: data.error ?? "Gagal memperbarui jumlah.",
          };
        }
        if (data.cart) setCart(data.cart);
        return { ok: true };
      } catch {
        return { ok: false, message: "Gangguan jaringan." };
      }
    },
    []
  );

  const removeItem = useCallback(
    async (itemId: string): Promise<CartActionResponse> => {
      try {
        const res = await fetch(`/api/cart/items/${encodeURIComponent(itemId)}`, {
          method: "DELETE",
        });
        const data = (await res.json()) as {
          cart?: CartSummaryDTO;
          error?: string;
          code?: string;
        };
        if (!res.ok) {
          return {
            ok: false,
            code: data.code,
            message: data.error ?? "Gagal menghapus item.",
          };
        }
        if (data.cart) setCart(data.cart);
        return { ok: true };
      } catch {
        return { ok: false, message: "Gangguan jaringan." };
      }
    },
    []
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        dbUnavailable,
        pulse,
        refresh,
        addItem,
        updateQty,
        removeItem,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart harus digunakan di dalam CartProvider.");
  }
  return ctx;
}
