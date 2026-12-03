import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import type { Product } from "../types";

export interface GiftBoxDraft { wrappingId?: string; ribbonColor?: string; recipientName?: string; cardMessage?: string }
interface Line { product: Product; quantity: number }
interface Ctx {
  lines: Line[]; giftBox: GiftBoxDraft | null; count: number; totalCents: number;
  add(p: Product, q?: number): void; setQty(id: string, q: number): void; remove(id: string): void;
  setGiftBox(g: GiftBoxDraft | null): void; clear(): void;
}
const CartCtx = createContext<Ctx>(null!);
export const useCart = () => useContext(CartCtx);
const KEY = "pekooc.cart.v1"; // non-sensitive: product snapshots only. Prices are re-validated by the server at checkout.

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ lines: Line[]; giftBox: GiftBoxDraft | null }>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) ?? "") ?? { lines: [], giftBox: null }; } catch { return { lines: [], giftBox: null }; }
  });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable */ } }, [state]);

  const add = (p: Product, q = 1) => setState((s) => {
    const ex = s.lines.find((l) => l.product.id === p.id);
    const lines = ex ? s.lines.map((l) => (l.product.id === p.id ? { ...l, quantity: Math.min(l.quantity + q, 20) } : l)) : [...s.lines, { product: p, quantity: q }];
    return { ...s, lines };
  });
  const setQty = (id: string, q: number) => setState((s) => ({ ...s, lines: s.lines.map((l) => (l.product.id === id ? { ...l, quantity: Math.max(1, Math.min(20, q)) } : l)) }));
  const remove = (id: string) => setState((s) => ({ ...s, lines: s.lines.filter((l) => l.product.id !== id) }));
  const value: Ctx = {
    lines: state.lines, giftBox: state.giftBox,
    count: state.lines.reduce((n, l) => n + l.quantity, 0),
    totalCents: state.lines.reduce((n, l) => n + l.quantity * l.product.priceCents, 0),
    add, setQty, remove,
    setGiftBox: (g) => setState((s) => ({ ...s, giftBox: g })),
    clear: () => setState({ lines: [], giftBox: null }),
  };
  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}
