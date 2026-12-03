import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { api } from "../lib/api";
import { toCents } from "../lib/format";
import type { Category, Paged, Product } from "../types";

export default function Shop() {
  const [sp, setSp] = useSearchParams();
  const [cats, setCats] = useState<Category[]>([]);
  const [data, setData] = useState<Paged<Product> | null>(null);
  const [min, setMin] = useState(sp.get("min") ?? "");
  const [max, setMax] = useState(sp.get("max") ?? "");
  useEffect(() => { api<{ items: Category[] }>("/categories").then((r) => setCats(r.items)).catch(() => undefined); }, []);
  const key = sp.toString();
  useEffect(() => {
    setData(null);
    const p = new URLSearchParams(sp);
    if (p.get("min")) p.set("min", String(toCents(p.get("min")!))); if (p.get("max")) p.set("max", String(toCents(p.get("max")!)));
    api<Paged<Product>>(`/products?${p}`).then(setData).catch(() => setData({ items: [], total: 0, page: 1, pageSize: 12 }));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); n.delete("page"); setSp(n); };
  const page = Number(sp.get("page") ?? 1), pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const kind = sp.get("kind");
  return (
    <div className="container section layout-2">
      <aside className="card col">
        <h3>Filters</h3>
        <div><label>Type</label><select value={kind ?? ""} onChange={(e) => { set("kind", e.target.value); set("category", ""); }}><option value="">Shopping & Gifts</option><option value="SHOPPING">Shopping</option><option value="GIFTS">Gifts</option></select></div>
        <div><label>Category</label><select value={sp.get("category") ?? ""} onChange={(e) => set("category", e.target.value)}><option value="">All</option>{cats.filter((c) => !kind || c.kind === kind).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></div>
        <div className="two"><div><label>Min price</label><input type="number" min={0} value={min} onChange={(e) => setMin(e.target.value)} onBlur={() => set("min", min)} /></div><div><label>Max price</label><input type="number" min={0} value={max} onChange={(e) => setMax(e.target.value)} onBlur={() => set("max", max)} /></div></div>
        <div><label>Sort</label><select value={sp.get("sort") ?? "new"} onChange={(e) => set("sort", e.target.value)}><option value="new">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select></div>
        <button className="btn ghost sm" onClick={() => { setMin(""); setMax(""); setSp({}); }}>Clear filters</button>
      </aside>
      <div>
        <h2>{sp.get("q") ? `Results for "${sp.get("q")}"` : kind === "GIFTS" ? "Gifts" : kind === "SHOPPING" ? "Shopping" : "All products"}</h2>
        {!data ? <p className="muted">Loading...</p> : data.items.length === 0 ? <div className="card muted">No products found.</div> : <div className="grid">{data.items.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
        {data && pages > 1 && <div className="row gap" style={{ marginTop: "1.2rem" }}><button className="btn sm ghost" disabled={page <= 1} onClick={() => set("page", String(page - 1))}>Prev</button><span>Page {page} / {pages}</span><button className="btn sm ghost" disabled={page >= pages} onClick={() => set("page", String(page + 1))}>Next</button></div>}
      </div>
    </div>
  );
}
