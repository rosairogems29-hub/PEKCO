import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { useAuth } from "../context/Auth";
import { api } from "../lib/api";
import { dateFmt, money } from "../lib/format";
import type { Order, Product, User } from "../types";

interface Reminder { id: string; title: string; recipientName?: string; date: string; type: string; remindDaysBefore: number }

function Orders() {
  const [items, setItems] = useState<Order[] | null>(null);
  useEffect(() => { api<{ items: Order[] }>("/orders").then((r) => setItems(r.items)); }, []);
  if (!items) return <p>Loading...</p>;
  if (!items.length) return <p className="muted">No orders yet.</p>;
  return <div className="card table-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Total</th></tr></thead><tbody>{items.map((o) => <tr key={o.id}><td><Link to={`/orders/${o.id}`}>#{o.id.slice(-8).toUpperCase()}</Link></td><td>{dateFmt(o.createdAt)}</td><td><span className="pill">{o.status}</span></td><td>{money(o.totalCents)}</td></tr>)}</tbody></table></div>;
}

function Wishlist() {
  const [items, setItems] = useState<Product[] | null>(null);
  useEffect(() => { api<{ items: Product[] }>("/account/wishlist").then((r) => setItems(r.items)); }, []);
  if (!items) return <p>Loading...</p>;
  return items.length ? <div className="grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div> : <p className="muted">Your wishlist is empty.</p>;
}

function Reminders() {
  const [items, setItems] = useState<Reminder[]>([]);
  const [f, setF] = useState({ title: "", recipientName: "", date: "", type: "BIRTHDAY", remindDaysBefore: 7 });
  const [err, setErr] = useState("");
  const load = () => api<{ items: Reminder[] }>("/account/reminders").then((r) => setItems(r.items));
  useEffect(() => { load(); }, []);
  const add = async (e: FormEvent) => { e.preventDefault(); setErr(""); try { await api("/account/reminders", { body: { ...f, recipientName: f.recipientName || undefined } }); setF({ ...f, title: "", recipientName: "", date: "" }); load(); } catch (e) { setErr((e as Error).message); } };
  return (
    <div className="layout-2" style={{ gridTemplateColumns: "340px 1fr" }}>
      <form className="card form wide" onSubmit={add}>
        <h3>New gift reminder</h3>
        <div><label>Title</label><input required value={f.title} placeholder="e.g. Mum's birthday" onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div><label>Recipient (optional)</label><input value={f.recipientName} onChange={(e) => setF({ ...f, recipientName: e.target.value })} /></div>
        <div className="two"><div><label>Date</label><input type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></div><div><label>Type</label><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="BIRTHDAY">Birthday</option><option value="ANNIVERSARY">Anniversary</option><option value="OTHER">Other</option></select></div></div>
        <div><label>Remind me (days before)</label><input type="number" min={0} max={60} value={f.remindDaysBefore} onChange={(e) => setF({ ...f, remindDaysBefore: Number(e.target.value) })} /></div>
        {err && <p className="error">{err}</p>}<button className="btn">Add reminder</button>
        <p className="muted small">Repeats every year. Delivered as in-app notifications (email/SMS not configured).</p>
      </form>
      <div className="card table-wrap"><table><thead><tr><th>Title</th><th>For</th><th>Date</th><th>Remind</th><th /></tr></thead><tbody>
        {items.map((r) => <tr key={r.id}><td>{r.title}</td><td>{r.recipientName ?? "-"}</td><td>{new Date(r.date).toLocaleDateString(undefined, { timeZone: "UTC" })}</td><td>{r.remindDaysBefore}d before</td><td><button className="btn sm ghost" onClick={() => api(`/account/reminders/${r.id}`, { method: "DELETE" }).then(load)}>Delete</button></td></tr>)}
        {!items.length && <tr><td colSpan={5} className="muted">No reminders yet.</td></tr>}</tbody></table></div>
    </div>
  );
}

function Profile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? ""); const [phone, setPhone] = useState(user?.phone ?? ""); const [msg, setMsg] = useState("");
  const [pw, setPw] = useState({ current: "", next: "" }); const [pwMsg, setPwMsg] = useState("");
  return (
    <div className="row wrap" style={{ alignItems: "flex-start" }}>
      <form className="card form" onSubmit={async (e) => { e.preventDefault(); try { const r = await api<{ user: User }>("/auth/me", { method: "PATCH", body: { name, phone: phone || null } }); setUser(r.user); setMsg("Saved"); } catch (e) { setMsg((e as Error).message); } }}>
        <h3>Profile</h3><div><label>Email</label><input value={user?.email} disabled /></div><div><label>Name</label><input value={name} onChange={(e) => setName(e.target.value)} /></div><div><label>Phone</label><input value={phone} onChange={(e) => setPhone(e.target.value)} /></div><button className="btn">Save</button><span className="ok">{msg}</span>
      </form>
      <form className="card form" onSubmit={async (e) => { e.preventDefault(); try { await api("/auth/me/password", { body: pw }); setPwMsg("Password changed"); setPw({ current: "", next: "" }); } catch (e) { setPwMsg((e as Error).message); } }}>
        <h3>Change password</h3><div><label>Current</label><input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div><div><label>New (min 10)</label><input type="password" minLength={10} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div><button className="btn">Update</button><span className="ok">{pwMsg}</span>
      </form>
    </div>
  );
}

export default function Account() {
  const [tab, setTab] = useState("orders");
  const tabs: [string, string][] = [["orders", "Orders"], ["wishlist", "Wishlist"], ["reminders", "Gift reminders"], ["profile", "Profile"]];
  return (
    <div className="container section">
      <h1>My account</h1>
      <div className="tabs">{tabs.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === "orders" && <Orders />}{tab === "wishlist" && <Wishlist />}{tab === "reminders" && <Reminders />}{tab === "profile" && <Profile />}
    </div>
  );
}
