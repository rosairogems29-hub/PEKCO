import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/Auth";
import { useCart } from "../context/Cart";
import { api } from "../lib/api";
import { money } from "../lib/format";
import type { Order } from "../types";

export default function Checkout() {
  const { user } = useAuth();
  const { lines, totalCents, giftBox, clear } = useCart();
  const nav = useNavigate();
  const [f, setF] = useState({ name: user?.name ?? "", phone: user?.phone ?? "", address: "", city: "", country: "", postalCode: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  if (!lines.length) return <div className="container section"><h1>Nothing to check out</h1><Link to="/shop">Shop</Link></div>;
  const on = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const { order } = await api<{ order: Order }>("/orders", { body: { items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })), shipping: { ...f, postalCode: f.postalCode || undefined }, paymentMethod: "COD", giftBox: giftBox ?? undefined } });
      clear(); nav(`/orders/${order.id}`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="container section layout-2" style={{ gridTemplateColumns: "1fr 340px" }}>
      <form className="card form wide" onSubmit={submit}>
        <h2>Shipping details</h2>
        <div className="two"><div><label>Full name</label><input required value={f.name} onChange={on("name")} /></div><div><label>Phone</label><input required value={f.phone} onChange={on("phone")} /></div></div>
        <div><label>Address</label><input required value={f.address} onChange={on("address")} /></div>
        <div className="two"><div><label>City</label><input required value={f.city} onChange={on("city")} /></div><div><label>Postal code</label><input value={f.postalCode} onChange={on("postalCode")} /></div></div>
        <div><label>Country</label><input required value={f.country} onChange={on("country")} /></div>
        <h3>Payment</h3>
        <label className="row gap"><input type="radio" checked readOnly style={{ width: "auto" }} /> Cash on delivery</label>
        <label className="row gap muted"><input type="radio" disabled style={{ width: "auto" }} /> Online card payment - not configured yet (requires a payment provider integration)</label>
        {err && <p className="error">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? "Placing order..." : "Place order"}</button>
      </form>
      <aside className="card"><h3>Summary</h3>{lines.map((l) => <div key={l.product.id} className="row between small"><span>{l.quantity} × {l.product.title}</span><span>{money(l.quantity * l.product.priceCents)}</span></div>)}
        <hr /><div className="row between"><strong>Subtotal</strong><strong>{money(totalCents)}</strong></div>{giftBox && <p className="small muted">+ gift wrapping (if selected) confirmed on order.</p>}</aside>
    </div>
  );
}
