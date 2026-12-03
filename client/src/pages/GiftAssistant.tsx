import { FormEvent, useState } from "react";
import ProductCard from "../components/ProductCard";
import { useAuth } from "../context/Auth";
import { api } from "../lib/api";
import { toCents } from "../lib/format";
import type { Product } from "../types";

export default function GiftAssistant() {
  const { aiConfigured } = useAuth();
  const [f, setF] = useState({ recipient: "", occasion: "", interests: "", budget: "" });
  const [res, setRes] = useState<{ mode: string; message: string; products: Product[] } | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { setRes(await api("/gifts/recommend", { body: { recipient: f.recipient, occasion: f.occasion, interests: f.interests, budgetCents: f.budget ? toCents(f.budget) : undefined } })); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="container section">
      <h1>✨ AI Gift Assistant</h1>
      {!aiConfigured && <div className="notice">AI is not configured on this server (no API key). The assistant uses simple keyword matching over your catalog until <code>ANTHROPIC_API_KEY</code> is set.</div>}
      <form className="card form wide" style={{ margin: "1rem 0" }} onSubmit={submit}>
        <div className="two"><div><label>Who is it for?</label><input value={f.recipient} placeholder="e.g. my sister, a colleague" onChange={(e) => setF({ ...f, recipient: e.target.value })} /></div><div><label>Occasion</label><input value={f.occasion} placeholder="e.g. birthday, anniversary" onChange={(e) => setF({ ...f, occasion: e.target.value })} /></div></div>
        <div><label>Interests / style</label><textarea rows={2} value={f.interests} onChange={(e) => setF({ ...f, interests: e.target.value })} /></div>
        <div><label>Maximum budget (optional)</label><input type="number" min={0} value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} /></div>
        {err && <p className="error">{err}</p>}<button className="btn" disabled={busy}>{busy ? "Thinking..." : "Suggest gifts"}</button>
      </form>
      {res && <><p className="card">{res.message} {res.mode === "ai" && <span className="pill">AI</span>}</p>
        {res.products.length > 0 && <div className="grid" style={{ marginTop: "1rem" }}>{res.products.map((p) => <ProductCard key={p.id} p={p} />)}</div>}</>}
    </div>
  );
}
