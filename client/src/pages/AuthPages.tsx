import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/Auth";

const home = (role: string) => (role === "ADMIN" ? "/admin" : role === "SELLER" ? "/seller" : "/account");

export function Login() {
  const { login } = useAuth(); const nav = useNavigate(); const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [err, setErr] = useState("");
  const submit = async (e: FormEvent) => { e.preventDefault(); setErr(""); try { const u = await login(email, password); nav(loc.state?.from ?? home(u.role)); } catch (e) { setErr((e as Error).message); } };
  return (
    <form className="card auth-box form" onSubmit={submit}>
      <h2>Welcome back</h2>
      <div><label>Email</label><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div><label>Password</label><input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      {err && <p className="error">{err}</p>}
      <button className="btn">Log in</button>
      <p className="muted small">New here? <Link to="/register">Create an account</Link> · <Link to="/sell">Become a seller</Link></p>
    </form>
  );
}

export function Register({ seller = false }: { seller?: boolean }) {
  const { register } = useAuth(); const nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", password: "", phone: "", storeName: "", description: "" }); const [err, setErr] = useState("");
  const on = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    try { const body = seller ? { ...f } : { name: f.name, email: f.email, password: f.password, phone: f.phone || undefined }; const u = await register(body, seller); nav(home(u.role)); }
    catch (e) { setErr((e as Error).message); }
  };
  return (
    <form className="card auth-box form" onSubmit={submit}>
      <h2>{seller ? "Open your PEKOOC store" : "Create your account"}</h2>
      {seller && <p className="muted small">Seller accounts are reviewed and approved by PEKOOC before products go live.</p>}
      <div><label>Full name</label><input required value={f.name} onChange={on("name")} /></div>
      <div><label>Email</label><input type="email" required value={f.email} onChange={on("email")} /></div>
      <div><label>Password (min 10 characters)</label><input type="password" minLength={10} required autoComplete="new-password" value={f.password} onChange={on("password")} /></div>
      <div><label>Phone (optional)</label><input value={f.phone} onChange={on("phone")} /></div>
      {seller && <><div><label>Store name</label><input required value={f.storeName} onChange={on("storeName")} /></div><div><label>About your store</label><textarea rows={3} value={f.description} onChange={on("description")} /></div></>}
      {err && <p className="error">{err}</p>}
      <button className="btn">{seller ? "Register as seller" : "Sign up"}</button>
      <p className="muted small">Already registered? <Link to="/login">Log in</Link></p>
    </form>
  );
}
