import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { RequireRole } from "./components/Guards";
import Home from "./pages/Home";
import Shop from "./pages/Shop";
import ProductPage from "./pages/ProductPage";
import CartPage from "./pages/CartPage";
import Checkout from "./pages/Checkout";
import { Login, Register } from "./pages/AuthPages";
import Account from "./pages/Account";
import OrderPage from "./pages/OrderPage";
import GiftBuilder from "./pages/GiftBuilder";
import GiftAssistant from "./pages/GiftAssistant";
import Seller from "./pages/Seller";
import Admin from "./pages/Admin";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/product/:slug" element={<ProductPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<RequireRole><Checkout /></RequireRole>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/sell" element={<Register seller />} />
        <Route path="/account" element={<RequireRole><Account /></RequireRole>} />
        <Route path="/orders/:id" element={<RequireRole><OrderPage /></RequireRole>} />
        <Route path="/gift-box" element={<GiftBuilder />} />
        <Route path="/assistant" element={<GiftAssistant />} />
        <Route path="/seller" element={<RequireRole roles={["SELLER"]}><Seller /></RequireRole>} />
        <Route path="/admin" element={<RequireRole roles={["ADMIN"]}><Admin /></RequireRole>} />
        <Route path="*" element={<div className="container section"><h1>Page not found</h1></div>} />
      </Routes>
    </Layout>
  );
}
