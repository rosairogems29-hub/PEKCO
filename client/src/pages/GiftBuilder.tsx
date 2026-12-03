import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/Cart";
import { api } from "../lib/api";
import { money } from "../lib/format";
import type { Paged, Product, Wrapping } from "../types";

const RIBBONS = [["Gold", "#c9a44c"], ["Emerald", "#1c7c5f"], ["Peacock", "#0a7fa5"], ["White", "#ffffff"]];

export default function GiftBuilder() {
  const { add, setGiftBox } = useCart(); const nav = useNavigate();
  const [q, setQ] = useState(""); const [results, setResults] = useState<Product[]>([]);
  const [chosen, setChosen] = useState<Map<string, { p: Product; n: number }>>(new Map());
  const [wraps, setWraps] = useState<Wrapping[]>([]);
  const [wrappingId, setWrappingId] = useState(""); const [ribbon, setRibbon] = useState(RIBBONS[0][1]);
  const [recipient, setRecipient] = useState(""); const [msg, setMsg] = useState("");
  useEffect(() => { api<{ items: Wrapping[] }>("/gifts/wrappings").then((r) => setWraps(r.items)).catch(() => undefined); }, []);
  useEffect(() => { const t = setTimeout(() => api<Paged<Product>>(`/products?pageSize=12${q ? `&q=${encodeURIComponent(q)}` : ""}`).then((r) => setResults(r.items)).catch(() => undefined), 300); return () => clearTimeout(t); }, [q]);
  const toggle = (p: Product) => setChosen((m) => { const n = new Map(m); n.has(p.id) ? n.delete(p.id) : n.set(p.id, { p, n: 1 }); return n; });
  const items = [...chosen.values()];
  const sub = items.reduce((s, i) => s + i.p.priceCents * i.n, 0);
  const w = wraps.find((x) => x.id === wrappingId);
  const finish = () => { items.forEach((i) => add(i.p, i.n)); setGiftBox({ wrappingId: wrappingId || undefined, ribbonColor: ribbon, recipientName: recipient || undefined, cardMessage: msg || undefined }); nav("/cart"); };
  return (
    <div className="container section layout-2" style={{ gridTemplateColumns: "1fr 380px" }}>
      <div>
        <h1>📦 Gift Box Builder</h1>
        <p className="muted">1) Pick items · 2) choose wrapping & ribbon · 3) write a card.</p>
        <input placeholder="Search items to add..." value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="grid" style={{ marginTop: "1rem" }}>
          {results.map((p) => <div key={p.id} className="card col" style={{ outline: chosen.has(p.id) ? "2px solid var(--teal)" : "none" }}><strong>{p.title}</strong><span className="muted small">{money(p.priceCents)}</span><button className="btn sm" onClick={() => toggle(p)}>{chosen.has(p.id) ? "Remove" : "Add to box"}</button></div>)}
          {!results.length && <p className="muted">No products found.</p>}
        </div>
      </div>
      <aside className="card col" style={{ position: "sticky", top: 84 }}>
        <div className="boxprev" style={{ ["--rib" as string]: ribbon }}><span>{items.length} item(s)</span></div>
        {items.map((i) => <div key={i.p.id} className="row between small"><span>{i.p.title}</span><input type="number" min={1} max={20} style={{ width: 60 }} value={i.n} onChange={(e) => setChosen((m) => new Map(m).set(i.p.id, { ...i, n: Math.max(1, Number(e.target.value)) }))} /></div>)}
        <div><label>Wrapping</label><select value={wrappingId} onChange={(e) => setWrappingId(e.target.value)}><option value="">No wrapping</option>{wraps.map((x) => <option key={x.id} value={x.id}>{x.name} ({money(x.priceCents)})</option>)}</select></div>
        <div><label>Ribbon</label><div className="row gap">{RIBBONS.map(([n, c]) => <button key={c} title={n} onClick={() => setRibbon(c)} style={{ width: 28, height: 28, borderRadius: "50%", background: c, border: ribbon === c ? "3px solid var(--ink)" : "1px solid var(--line)", cursor: "pointer" }} />)}</div></div>
        <div><label>Recipient name</label><input value={recipient} onChange={(e) => setRecipient(e.target.value)} /></div>
        <div><label>Greeting card message</label><textarea rows={3} maxLength={500} value={msg} onChange={(e) => setMsg(e.target.value)} /></div>
        <div className="giftcard">{recipient && `Dear ${recipient},\n\n`}{msg || "Your message appears here..."}</div>
        <strong>Items: {money(sub)}{w ? ` + wrapping ${money(w.priceCents)}` : ""}</strong>
        <button className="btn gold" disabled={!items.length} onClick={finish}>Add gift box to cart</button>
      </aside>
    </div>
  );
}
