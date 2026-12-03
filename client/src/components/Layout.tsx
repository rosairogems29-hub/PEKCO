import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/Auth";
import { useCart } from "../context/Cart";
import { api } from "../lib/api";
import { dateFmt } from "../lib/format";

interface Note { id: string; title: string; body: string; read: boolean; createdAt: string }

function Bell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ items: Note[]; unread: number }>({ items: [], unread: 0 });
  const load = () => api<{ items: Note[]; unread: number }>("/account/notifications").then(setData).catch(() => undefined);
  useEffect(() => { if (user) { load(); const t = setInterval(load, 60000); return () => clearInterval(t); } }, [user]);
  if (!user) return null;
  return (
    <div className="bell">
      <button className="icon-btn" aria-label="Notifications" onClick={() => { setOpen(!open); if (!open && data.unread) api("/account/notifications/read-all", { body: {} }).then(load); }}>
        🔔{data.unread > 0 && <span className="dot">{data.unread}</span>}
      </button>
      {open && (
        <div className="glass dropdown">
          {data.items.length === 0 && <p className="muted small">No notifications yet.</p>}
          {data.items.map((n) => (<div key={n.id} className={`note ${n.read ? "" : "unread"}`}><strong>{n.title}</strong><p>{n.body}</p><span className="muted small">{dateFmt(n.createdAt)}</span></div>))}
        </div>
      )}
    </div>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [menu, setMenu] = useState(false);
  const search = (e: FormEvent) => { e.preventDefault(); nav(`/shop?q=${encodeURIComponent(q)}`); setMenu(false); };
  return (
    <>
      <header className="glass topbar">
        <div className="container row between">
          <Link to="/" className="brand"><img src="/pekooc-logo.png" alt="PEKOOC" /></Link>
          <nav className={`nav ${menu ? "open" : ""}`} onClick={() => setMenu(false)}>
            <NavLink to="/shop?kind=SHOPPING">Shopping</NavLink>
            <NavLink to="/shop?kind=GIFTS">Gifts</NavLink>
            <NavLink to="/gift-box">Gift Box</NavLink>
            <NavLink to="/assistant">AI Gift Assistant</NavLink>
          </nav>
          <form onSubmit={search} className="search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products..." aria-label="Search" /></form>
          <div className="row gap">
            <Bell />
            <Link to="/cart" className="icon-btn" aria-label="Cart">🛒{count > 0 && <span className="dot">{count}</span>}</Link>
            {user ? (
              <div className="row gap">
                {user.role === "ADMIN" && <Link className="btn sm ghost" to="/admin">Admin</Link>}
                {user.role === "SELLER" && <Link className="btn sm ghost" to="/seller">Seller</Link>}
                <Link className="btn sm ghost" to="/account">{user.name.split(" ")[0]}</Link>
                <button className="btn sm" onClick={() => logout().then(() => nav("/"))}>Log out</button>
              </div>
            ) : (<div className="row gap"><Link className="btn sm ghost" to="/login">Log in</Link><Link className="btn sm" to="/register">Sign up</Link></div>)}
            <button className="icon-btn burger" onClick={() => setMenu(!menu)} aria-label="Menu">☰</button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div className="container row between wrap">
          <img src="/pekooc-logo.png" alt="PEKOOC" height={36} />
          <span className="muted small"><Link to="/sell">Sell on PEKOOC</Link> · © {new Date().getFullYear()} PEKOOC · pekooc.com</span>
        </div>
      </footer>
    </>
  );
}
