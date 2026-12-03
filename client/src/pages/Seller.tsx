import { FormEvent, useEffect, useState } from "react";
import { api } from "../lib/api";
import { dateFmt, money, toCents } from "../lib/format";
import type { Category, Product } from "../types";

interface SellerOrderItem { id: string; title: string; quantity: number; unitPriceCents: number; status: string; order: { id: string; createdAt: string; shipName: string; shipPhone: string; shipAddress: string; shipCity: string; shipCountry: string; paymentMethod: string; giftBox?: { cardMessage?: string } | null } }
const empty = { title: "", description: "", price: "", stock: "0", categoryId: "", imageUrl: "", tags: "", status: "DRAFT" };

export default function Seller() {
  const [seller, setSeller] = useState<{ storeName: string; status: string } | null>(null);
  const [stats, setStats] = useState<{ revenueCents: number; unitsSold: number; activeProducts: number; lowStock: number } | null>(null);
  const [tab, setTab] = useState("products");
  const [products, setProducts] = useState<Product[]>([]); const [orders, setOrders] = useState<SellerOrderItem[]>([]); const [cats, setCats] = useState<Category[]>([]);
  const [f, setF] = useState(empty); const [editing, setEditing] = useState<string | null>(null); const [err, setErr] = useState("");
  const load = () => {
    api<{ seller: { storeName: string; status: string } }>("/seller/me").then((r) => setSeller(r.seller));
    api<typeof stats>("/seller/stats").then(setStats);
    api<{ items: Product[] }>("/seller/products").then((r) => setProducts(r.items));
    api<{ items: SellerOrderItem[] }>("/seller/orders").then((r) => setOrders(r.items));
  };
  useEffect(() => { load(); api<{ items: Category[] }>("/categories").then((r) => setCats(r.items)); }, []);
  const approved = seller?.status === "APPROVED";
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    const body = { title: f.title, description: f.description, priceCents: toCents(f.price), stock: Number(f.stock), categoryId: f.categoryId, imageUrl: f.imageUrl || null, tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean), status: f.status };
    try { editing ? await api(`/seller/products/${editing}`, { method: "PATCH", body }) : await api("/seller/products", { body }); setF(empty); setEditing(null); load(); } catch (e) { setErr((e as Error).message); }
  };
  const edit = (p: Product) => { setEditing(p.id); setF({ title: p.title, description: p.description, price: String(p.priceCents / 100), stock: String(p.stock), categoryId: p.category.id, imageUrl: p.imageUrl ?? "", tags: p.tags.join(", "), status: p.status ?? "DRAFT" }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const setStatus = (id: string, status: string) => api(`/seller/order-items/${id}/status`, { method: "PATCH", body: { status } }).then(load).catch((e) => alert(e.message));
  return (
    <div className="container section">
      <h1>Seller dashboard {seller && <span className="muted">· {seller.storeName}</span>}</h1>
      {seller && !approved && <div className="notice">Your store is <strong>{seller.status}</strong>. You can prepare drafts only after approval by a PEKOOC admin.</div>}
      {stats && <div className="stats" style={{ margin: "1rem 0" }}>
        <div className="card stat"><b>{money(stats.revenueCents)}</b>Revenue</div><div className="card stat"><b>{stats.unitsSold}</b>Units sold</div><div className="card stat"><b>{stats.activeProducts}</b>Active products</div><div className="card stat"><b>{stats.lowStock}</b>Low stock (≤5)</div></div>}
      <div className="tabs">{["products", "orders"].map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
      {tab === "products" && <>
        <form className="card form wide" onSubmit={save}>
          <h3>{editing ? "Edit product" : "Add product"}</h3>
          <div className="two"><div><label>Title</label><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div><div><label>Category</label><select required value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}><option value="">Select...</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.kind} · {c.name}</option>)}</select></div></div>
          <div><label>Description</label><textarea required rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <div className="two"><div><label>Price</label><input type="number" step="0.01" min="0.01" required value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></div><div><label>Stock</label><input type="number" min="0" required value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} /></div></div>
          <div className="two"><div><label>Image URL (https)</label><input value={f.imageUrl} onChange={(e) => setF({ ...f, imageUrl: e.target.value })} /></div><div><label>Tags (comma separated)</label><input value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} /></div></div>
          <div><label>Status</label><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option>DRAFT</option><option>ACTIVE</option><option>ARCHIVED</option></select></div>
          {err && <p className="error">{err}</p>}<div className="row gap"><button className="btn" disabled={!approved}>{editing ? "Save changes" : "Create product"}</button>{editing && <button type="button" className="btn ghost" onClick={() => { setEditing(null); setF(empty); }}>Cancel</button>}</div>
        </form>
        <div className="card table-wrap" style={{ marginTop: "1rem" }}><table><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Status</th><th /></tr></thead><tbody>{products.map((p) => <tr key={p.id}><td>{p.title}</td><td>{money(p.priceCents)}</td><td>{p.stock}</td><td><span className="pill">{p.status}</span></td><td><button className="btn sm ghost" onClick={() => edit(p)}>Edit</button></td></tr>)}</tbody></table></div>
      </>}
      {tab === "orders" && <div className="card table-wrap"><table><thead><tr><th>Order</th><th>Item</th><th>Ship to</th><th>Status</th><th>Update</th></tr></thead><tbody>{orders.map((o) => <tr key={o.id}><td>#{o.order.id.slice(-8).toUpperCase()}<div className="small muted">{dateFmt(o.order.createdAt)}</div></td><td>{o.quantity} × {o.title}{o.order.giftBox?.cardMessage && <div className="small muted">Card: "{o.order.giftBox.cardMessage}"</div>}</td><td className="small">{o.order.shipName}, {o.order.shipPhone}<br />{o.order.shipAddress}, {o.order.shipCity}, {o.order.shipCountry}<br />{o.order.paymentMethod}</td><td><span className="pill">{o.status}</span></td><td>{o.status !== "CANCELLED" && <select value="" onChange={(e) => e.target.value && setStatus(o.id, e.target.value)}><option value="">Set...</option>{["CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"].map((s) => <option key={s}>{s}</option>)}</select>}</td></tr>)}{!orders.length && <tr><td colSpan={5} className="muted">No orders yet.</td></tr>}</tbody></table></div>}
    </div>
  );
}
