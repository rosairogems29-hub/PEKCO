import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../lib/api";
import { dateFmt, money } from "../lib/format";
import type { Order } from "../types";

export default function OrderPage() {
  const { id } = useParams();
  const [o, setO] = useState<Order | null>(null); const [err, setErr] = useState("");
  const load = () => api<{ order: Order }>(`/orders/${id}`).then((r) => setO(r.order)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <div className="container section"><h1>{err}</h1></div>;
  if (!o) return <div className="container section">Loading...</div>;
  return (
    <div className="container section">
      <h1>Order #{o.id.slice(-8).toUpperCase()}</h1>
      <div className="layout-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <div className="card">
          <h3>Tracking</h3>
          <ul className="timeline">{o.events?.map((e) => <li key={e.id}><strong>{e.status}</strong><div className="small muted">{dateFmt(e.createdAt)}{e.note ? ` · ${e.note}` : ""}</div></li>)}</ul>
          {["PENDING", "CONFIRMED"].includes(o.status) && <button className="btn danger sm" onClick={async () => { if (confirm("Cancel this order?")) { await api(`/orders/${o.id}/cancel`, { body: {} }); load(); } }}>Cancel order</button>}
        </div>
        <div className="card">
          <h3>Items</h3>
          {o.items.map((i) => <div key={i.id} className="row between small"><span>{i.quantity} × {i.title} <span className="pill">{i.status}</span></span><span>{money(i.unitPriceCents * i.quantity)}</span></div>)}
          {o.giftBox && <p className="small">🎁 Gift: {o.giftBox.wrapping?.name ?? "no wrapping"}{o.giftBox.cardMessage ? ` · card: "${o.giftBox.cardMessage}"` : ""}</p>}
          <hr /><div className="row between"><strong>Total</strong><strong>{money(o.totalCents)}</strong></div>
          <p className="small muted">Payment: {o.paymentMethod} · {o.paymentStatus}<br />Ship to: {o.shipName}, {o.shipAddress}, {o.shipCity}, {o.shipCountry}</p>
        </div>
      </div>
    </div>
  );
}
