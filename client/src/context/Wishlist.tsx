import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "./Auth";
import type { Product } from "../types";

interface Ctx { ids: Set<string>; toggle(productId: string): Promise<boolean>; reload(): void }
const WCtx = createContext<Ctx>(null!);
export const useWishlist = () => useContext(WCtx);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());
  const reload = useCallback(() => {
    if (!user) return setIds(new Set());
    api<{ items: Product[] }>("/account/wishlist").then((r) => setIds(new Set(r.items.map((p) => p.id)))).catch(() => undefined);
  }, [user]);
  useEffect(reload, [reload]);
  /** returns false when the visitor must log in first */
  const toggle = async (id: string) => {
    if (!user) return false;
    if (ids.has(id)) { await api(`/account/wishlist/${id}`, { method: "DELETE" }); setIds((s) => { const n = new Set(s); n.delete(id); return n; }); }
    else { await api(`/account/wishlist/${id}`, { method: "POST", body: {} }); setIds((s) => new Set(s).add(id)); }
    return true;
  };
  return <WCtx.Provider value={{ ids, toggle, reload }}>{children}</WCtx.Provider>;
}
