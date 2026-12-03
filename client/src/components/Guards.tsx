import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/Auth";
import type { Role } from "../types";

/** UI-level guard only. Real authorization is enforced by the API on every request. */
export function RequireRole({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="container section">Loading...</div>;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (roles && !roles.includes(user.role)) return <div className="container section"><h1>Access denied</h1></div>;
  return <>{children}</>;
}
