import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../lib/api";
import { setCurrency } from "../lib/format";
import type { User } from "../types";

interface Ctx {
  user: User | null; loading: boolean; aiConfigured: boolean;
  login(email: string, password: string): Promise<User>;
  register(body: Record<string, unknown>, seller?: boolean): Promise<User>;
  logout(): Promise<void>; setUser(u: User | null): void;
}
const AuthCtx = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiConfigured, setAi] = useState(false);

  useEffect(() => {
    Promise.all([
      api<{ user: User | null }>("/auth/me").then((r) => setUser(r.user)).catch(() => undefined),
      api<{ currency: string; aiConfigured: boolean }>("/config").then((c) => { setCurrency(c.currency); setAi(c.aiConfigured); }).catch(() => undefined),
    ]).finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const r = await api<{ user: User }>("/auth/login", { body: { email, password } });
    setUser(r.user); return r.user;
  }, []);
  const register = useCallback(async (body: Record<string, unknown>, seller = false) => {
    const r = await api<{ user: User }>(seller ? "/auth/register-seller" : "/auth/register", { body });
    setUser(r.user); return r.user;
  }, []);
  const logout = useCallback(async () => { await api("/auth/logout", { method: "POST", body: {} }); setUser(null); }, []);

  return <AuthCtx.Provider value={{ user, loading, aiConfigured, login, register, logout, setUser }}>{children}</AuthCtx.Provider>;
}
