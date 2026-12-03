import { FormEvent, useEffect, useState } from "react";
import { api } from "../lib/api";
import { dateFmt, money, toCents } from "../lib/format";
import type { Category, Wrapping } from "../types";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const useList = (path: string) => { const [items, setItems] = useState<Row[]>([]); const load = () => api<{ items: Row[] }>(path).then((r) => setItems(r.items)); useEffect(() => { load(); }, [path]); return [items, load] as const; }; // eslint-disable-line react-hooks/exhaustive-deps
const patch = (path: string, body: unknown) => api(path, { method: "PATCH", body });

function Overview() {
  const [o, setO] = useState<Row | null>(null); const [a, setA] = useState<Row | null>(null);
  useEffect(() => { api<Row>("/admin/overview").then(setO); api<Row>("/admin/analytics").then(setA); }, []);
  if (!o) return <p>Loading...</p>;
  const List = ({ title, rows, k, v }: { title: string; rows?: Row[]; k: string; v: string }) => <div className="card"><h3>{title}</h3>{rows?.length ? rows.map((r, i) => <div key={i} className="row between small"><span>{r[k]}</span><strong>{r[v]}</strong></div>) : <p className="muted small">No data yet.</p>}</div>;
  return <>
    <div className="stats"><div className="card stat"><b>{o.users}</b>Users</div><div className="card stat"><b>{o.sellers}</b>Sellers ({o.pendingSellers} pending)</div><div className="card stat"><b>{o.products}</b>Active products</div><div className="card stat"><b>{o.orders}</b>Orders</div><div className="card stat"><b>{money(o.revenueCents)}</b>Revenue</div><div className="card stat"><b>{o.lowStock}</b>Low stock</div></div>
    <h2 style={{ marginTop: "1.4rem" }}>Analytics · last 30 days</h2>
    <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))" }}>
      <List title="Top searches" rows={a?.topSearches} k="query" v="count" /><List title="Searches with no results (demand gaps)" rows={a?.zeroResultSearches} k="query" v="count" />
      <List title="Most viewed products" rows={a?.topViewed} k="title" v="views" /><List title="Best sellers (units)" rows={a?.topSold} k="title" v="units" />
      <div className="card"><h3>Daily sales</h3>{a?.daily?.length ? a.daily.map((d: Row) => <div key={d.date} className="row between small"><span>{d.date}</span><span>{d.orders} orders · {money(d.revenueCents)}</span></div>) : <p className="muted small">No orders yet.</p>}</div>
    </div></>;
}

function Sellers() { const [items, load] = useList("/admin/sellers"); return <div className="card table-wrap"><table><thead><tr><th>Store</th><th>Owner</th><th>Products</th><th>Status</th></tr></thead><tbody>{items.map((s) => <tr key={s.id}><td>{s.storeName}</td><td>{s.user.name}<div className="small muted">{s.user.email}</div></td><td>{s._count.products}</td><td><select value={s.status} onChange={(e) => patch(`/admin/sellers/${s.id}`, { status: e.target.value }).then(load)}>{["PENDING", "APPROVED", "SUSPENDED"].map((x) => <option key={x}>{x}</option>)}</select></td></tr>)}</tbody></table></div>; }

function Products() { const [items, load] = useList("/admin/products"); return <div className="card table-wrap"><table><thead><tr><th>Product</th><th>Seller</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead><tbody>{items.map((p) => <tr key={p.id}><td>{p.title} {p.isDemo && <span className="pill warn">DEMO</span>}</td><td>{p.seller.storeName}</td><td>{money(p.priceCents)}</td><td><input type="number" min={0} defaultValue={p.stock} style={{ width: 80 }} onBlur={(e) => Number(e.target.value) !== p.stock && patch(`/admin/products/${p.id}`, { stock: Number(e.target.value) }).then(load)} /></td><td><select value={p.status} onChange={(e) => patch(`/admin/products/${p.id}`, { status: e.target.value }).then(load)}>{["DRAFT", "ACTIVE", "ARCHIVED"].map((x) => <option key={x}>{x}</option>)}</select></td></tr>)}</tbody></table></div>; }

function Orders() { const [items, load] = useList("/admin/orders"); return <div className="card table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Order status</th><th>Payment</th></tr></thead><tbody>{items.map((o) => <tr key={o.id}><td>#{o.id.slice(-8).toUpperCase()}<div className="small muted">{dateFmt(o.createdAt)}</div></td><td>{o.user.name}<div className="small muted">{o.user.email}</div></td><td>{money(o.totalCents)}<div className="small muted">{o.paymentMethod}</div></td><td><select value={o.status} onChange={(e) => patch(`/admin/orders/${o.id}`, { status: e.target.value }).then(load)}>{["PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"].map((x) => <option key={x}>{x}</option>)}</select></td><td><select value={o.paymentStatus} onChange={(e) => patch(`/admin/orders/${o.id}`, { paymentStatus: e.target.value }).then(load)}>{["UNPAID", "PAID", "FAILED", "REFUNDED"].map((x) => <option key={x}>{x}</option>)}</select></td></tr>)}</tbody></table></div>; }

function Users() { const [items, load] = useList("/admin/users"); return <div className="card table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th /></tr></thead><tbody>{items.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td><span className="pill">{u.role}</span></td><td>{dateFmt(u.createdAt)}</td><td><button className={`btn sm ${u.disabled ? "" : "danger"}`} onClick={() => patch(`/admin/users/${u.id}`, { disabled: !u.disabled }).then(load).catch((e) => alert(e.message))}>{u.disabled ? "Enable" : "Disable"}</button></td></tr>)}</tbody></table></div>; }

function Catalog() {
  const [cats, setCats] = useState<Category[]>([]); const [wraps, setWraps] = useState<Wrapping[]>([]);
  const [c, setC] = useState({ name: "", kind: "SHOPPING" }); const [w, setW] = useState({ name: "", price: "0" });
  const load = () => { api<{ items: Category[] }>("/categories").then((r) => setCats(r.items)); api<{ items: Wrapping[] }>("/gifts/wrappings").then((r) => setWraps(r.items)); };
  useEffect(load, []);
  const addCat = (e: FormEvent) => { e.preventDefault(); api("/admin/categories", { body: c }).then(() => { setC({ ...c, name: "" }); load(); }).catch((e) => alert(e.message)); };
  const addWrap = (e: FormEvent) => { e.preventDefault(); api("/admin/wrappings", { body: { name: w.name, priceCents: toCents(w.price) } }).then(() => { setW({ name: "", price: "0" }); load(); }).catch((e) => alert(e.message)); };
  return <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))" }}>
    <div className="card col"><h3>Categories</h3>{cats.map((x) => <div key={x.id} className="row between small"><span>{x.name}</span><span className="pill">{x.kind}</span></div>)}
      <form className="row gap" onSubmit={addCat}><input required placeholder="New category" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /><select value={c.kind} onChange={(e) => setC({ ...c, kind: e.target.value })} style={{ width: 130 }}><option>SHOPPING</option><option>GIFTS</option></select><button className="btn sm">Add</button></form></div>
    <div className="card col"><h3>Gift wrapping options</h3>{wraps.map((x) => <div key={x.id} className="row between small"><span>{x.name} · {money(x.priceCents)}</span><button className="btn sm ghost" onClick={() => patch(`/admin/wrappings/${x.id}`, { active: false }).then(load)}>Deactivate</button></div>)}
      <form className="row gap" onSubmit={addWrap}><input required placeholder="Name" value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} /><input type="number" step="0.01" min="0" style={{ width: 100 }} value={w.price} onChange={(e) => setW({ ...w, price: e.target.value })} /><button className="btn sm">Add</button></form></div></div>;
}

export default function Admin() {
  const [tab, setTab] = useState("overview");
  const tabs: [string, JSX.Element][] = [["overview", <Overview />], ["sellers", <Sellers />], ["products", <Products />], ["orders", <Orders />], ["users", <Users />], ["catalog", <Catalog />]];
  return <div className="container section"><h1>Admin dashboard</h1><div className="tabs">{tabs.map(([k]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>{tabs.find(([k]) => k === tab)![1]}</div>;
}
