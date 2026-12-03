import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useCart } from "../context/Cart";
import { useWishlist } from "../context/Wishlist";
import { api } from "../lib/api";
import { money } from "../lib/format";
import type { Product } from "../types";

export default function ProductPage() {
  const { slug } = useParams();
  const [p, setP] = useState<Product | null>(null);
  const [err, setErr] = useState("");
  const [qty, setQty] = useState(1);
  const { add } = useCart();
  const { ids, toggle } = useWishlist();
  const nav = useNavigate();
  useEffect(() => { api<{ product: Product }>(`/products/${slug}`).then((r) => setP(r.product)).catch((e) => setErr(e.message)); }, [slug]);
  if (err) return <div className="container section"><h1>{err}</h1><Link to="/shop">Back to shop</Link></div>;
  if (!p) return <div className="container section">Loading...</div>;
  return (
    <div className="container section">
      <div className="layout-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <div className="card thumb" style={{ aspectRatio: "1/1", padding: 0, overflow: "hidden" }}>{p.imageUrl ? <img src={p.imageUrl} alt={p.title} /> : <span className="ph">PEKOOC</span>}</div>
        <div className="col">
          <span className="pill">{p.category.kind === "GIFTS" ? "Gift" : "Shopping"} · {p.category.name}</span>
          {p.isDemo && <span className="notice">DEMO product - placeholder data, not a real item.</span>}
          <h1>{p.title}</h1><span className="muted">Sold by {p.seller.storeName}</span>
          <h2 className="price">{money(p.priceCents)}</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{p.description}</p>
          <p>{p.stock > 0 ? <span className="ok">{p.stock <= 5 ? `Only ${p.stock} left` : "In stock"}</span> : <span className="error">Out of stock</span>}</p>
          <div className="row gap"><input type="number" min={1} max={Math.min(20, p.stock)} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} style={{ width: 80 }} /><button className="btn" disabled={p.stock < 1} onClick={() => { add(p, qty); nav("/cart"); }}>Add to cart</button>
            <button className="btn ghost" onClick={async () => { if (!(await toggle(p.id))) nav("/login"); }}>{ids.has(p.id) ? "♥ In wishlist" : "♡ Wishlist"}</button></div>
          <div className="row gap wrap">{p.tags.map((t) => <span key={t} className="pill">#{t}</span>)}</div>
        </div>
      </div>
    </div>
  );
}
