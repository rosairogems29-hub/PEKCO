import { Link } from "react-router-dom";
import { useCart } from "../context/Cart";
import { money } from "../lib/format";

export default function CartPage() {
  const { lines, setQty, remove, totalCents, giftBox, setGiftBox } = useCart();
  if (!lines.length) return <div className="container section"><h1>Your cart is empty</h1><Link className="btn" to="/shop">Start shopping</Link></div>;
  return (
    <div className="container section">
      <h1>Cart</h1>
      <div className="card table-wrap"><table>
        <thead><tr><th>Item</th><th>Price</th><th>Qty</th><th>Total</th><th /></tr></thead>
        <tbody>{lines.map(({ product: p, quantity }) => (
          <tr key={p.id}><td><Link to={`/product/${p.slug}`}>{p.title}</Link></td><td>{money(p.priceCents)}</td>
            <td><input type="number" min={1} max={20} value={quantity} onChange={(e) => setQty(p.id, Number(e.target.value))} style={{ width: 70 }} /></td>
            <td>{money(p.priceCents * quantity)}</td><td><button className="btn sm ghost" onClick={() => remove(p.id)}>Remove</button></td></tr>))}</tbody>
      </table></div>
      {giftBox && <div className="notice" style={{ marginTop: "1rem" }}>🎁 Gift box options attached (wrapping & card). <button className="btn sm ghost" onClick={() => setGiftBox(null)}>Remove gift options</button></div>}
      <div className="row between" style={{ marginTop: "1rem" }}><h2>Subtotal: {money(totalCents)}</h2><Link className="btn" to="/checkout">Checkout</Link></div>
      <p className="muted small">Final price (including any wrapping fee) is confirmed by the server at checkout.</p>
    </div>
  );
}
