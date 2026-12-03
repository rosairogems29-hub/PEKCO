import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/Cart";
import { useWishlist } from "../context/Wishlist";
import { money } from "../lib/format";
import type { Product } from "../types";

export default function ProductCard({ p }: { p: Product }) {
  const { add } = useCart();
  const { ids, toggle } = useWishlist();
  const nav = useNavigate();
  const liked = ids.has(p.id);
  return (
    <article className="card product">
      <Link to={`/product/${p.slug}`} className="thumb">
        {p.imageUrl ? <img src={p.imageUrl} alt={p.title} loading="lazy" /> : <span className="ph">PEKOOC</span>}
        {p.isDemo && <span className="badge demo">DEMO</span>}
      </Link>
      <button className={`heart ${liked ? "on" : ""}`} aria-label="Toggle wishlist" onClick={async () => { if (!(await toggle(p.id))) nav("/login"); }}>{liked ? "♥" : "♡"}</button>
      <div className="body">
        <span className="muted small">{p.category.name}</span>
        <Link to={`/product/${p.slug}`} className="title">{p.title}</Link>
        <span className="muted small">by {p.seller.storeName}</span>
        <div className="row between">
          <strong className="price">{money(p.priceCents)}</strong>
          <button className="btn sm" disabled={p.stock < 1} onClick={() => add(p)}>{p.stock < 1 ? "Sold out" : "Add"}</button>
        </div>
      </div>
    </article>
  );
}
