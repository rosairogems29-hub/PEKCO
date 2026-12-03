export type Role = "CUSTOMER" | "SELLER" | "ADMIN";
export interface User { id: string; name: string; email: string; role: Role; phone?: string | null }
export interface Category { id: string; name: string; slug: string; kind: "SHOPPING" | "GIFTS" }
export interface Product {
  id: string; title: string; slug: string; description: string; priceCents: number; stock: number;
  imageUrl?: string | null; tags: string[]; isDemo: boolean; status?: string;
  category: Category; seller: { storeName: string };
}
export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number }
export interface Wrapping { id: string; name: string; description: string; priceCents: number }
export interface OrderItem { id: string; title: string; unitPriceCents: number; quantity: number; status: string }
export interface Order {
  id: string; status: string; paymentMethod: string; paymentStatus: string; totalCents: number; currency: string; createdAt: string;
  shipName: string; shipAddress: string; shipCity: string; shipCountry: string;
  items: OrderItem[]; events?: { id: string; status: string; note?: string | null; createdAt: string }[];
  giftBox?: { cardMessage?: string | null; recipientName?: string | null; ribbonColor?: string | null; wrapping?: Wrapping | null } | null;
}
