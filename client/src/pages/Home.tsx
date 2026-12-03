import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { api } from "../lib/api";
import { banners } from "../content/banners";
import type { Paged, Product } from "../types";

function Section({ title, kind, to }: { title: string; kind: string; to: string }) {
  const [items, setItems] = useState<Product[] | null>(null);
  useEffect(() => { api<Paged<Product>>(`/products?kind=${kind}&pageSize=8`).then((r) => setItems(r.items)).catch(() => setItems([])); }, [kind]);
  return (
    <section className="section">
      <div className="row between"><h2>{title}</h2><Link to={to}>View all →</Link></div>
      {items === null ? <p className="muted">Loading...</p> : items.length === 0 ? (
        <div className="card muted">No products yet. Sellers can list products from their dashboard (or run the demo seed in development).</div>
      ) : <div className="grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
    </section>
  );
}

export default function Home() {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % banners.length), 6000); return () => clearInterval(t); }, []);
  const b = banners[i];
  return (
    <div className="container">
      <div className="hero" key={i}>
        <div className="fade">
          <div className="goldline" />
          <h1>{b.title}</h1><p>{b.text}</p>
          <Link className="btn gold" to={b.to}>{b.cta}</Link>
        </div>
        <div className="dots">{banners.map((_, n) => <button key={n} className={n === i ? "on" : ""} onClick={() => setI(n)} aria-label={`Banner ${n + 1}`} />)}</div>
      </div>
      <div className="grid" style={{ marginTop: "1.4rem" }}>
        <Link to="/shop?kind=SHOPPING" className="card"><h3>🛍 Shopping</h3><p className="muted">Everyday products from multiple sellers.</p></Link>
        <Link to="/shop?kind=GIFTS" className="card"><h3>🎁 Gifts</h3><p className="muted">Ideas for every occasion.</p></Link>
        <Link to="/gift-box" className="card"><h3>📦 Gift Box Builder</h3><p className="muted">Combine items, wrap and add a card.</p></Link>
        <Link to="/assistant" className="card"><h3>✨ AI Gift Assistant</h3><p className="muted">Describe the person, get ideas.</p></Link>
      </div>
      <Section title="Gift ideas" kind="GIFTS" to="/shop?kind=GIFTS" />
      <Section title="Latest in Shopping" kind="SHOPPING" to="/shop?kind=SHOPPING" />
    </div>
  );
}
