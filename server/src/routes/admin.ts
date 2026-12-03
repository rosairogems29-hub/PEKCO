import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { h, HttpError, slugify } from "../lib/http";
import { requireRole } from "../middleware/auth";
import { notify } from "../lib/notify";

export const adminRouter = Router();
adminRouter.use(requireRole("ADMIN"));

adminRouter.get("/overview", h(async (_req, res) => {
  const [users, sellers, pendingSellers, products, orders, revenue, lowStock] = await Promise.all([
    prisma.user.count(),
    prisma.sellerProfile.count(),
    prisma.sellerProfile.count({ where: { status: "PENDING" } }),
    prisma.product.count({ where: { status: "ACTIVE" } }),
    prisma.order.count(),
    prisma.order.aggregate({ _sum: { totalCents: true }, where: { status: { not: "CANCELLED" } } }),
    prisma.product.count({ where: { status: "ACTIVE", stock: { lte: 5 } } }),
  ]);
  res.json({ users, sellers, pendingSellers, products, orders, revenueCents: revenue._sum.totalCents ?? 0, lowStock });
}));

// ---- Users ----
adminRouter.get("/users", h(async (_req, res) => {
  res.json({ items: await prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 200, select: { id: true, name: true, email: true, role: true, disabled: true, createdAt: true } }) });
}));
adminRouter.patch("/users/:id", h(async (req, res) => {
  const d = z.object({ disabled: z.boolean() }).parse(req.body);
  if (req.params.id === req.user!.id) throw new HttpError(400, "You cannot disable your own account");
  await prisma.user.update({ where: { id: req.params.id }, data: d });
  res.json({ ok: true });
}));

// ---- Sellers ----
adminRouter.get("/sellers", h(async (_req, res) => {
  res.json({ items: await prisma.sellerProfile.findMany({ orderBy: { createdAt: "desc" }, include: { user: { select: { name: true, email: true } }, _count: { select: { products: true } } } }) });
}));
adminRouter.patch("/sellers/:id", h(async (req, res) => {
  const d = z.object({ status: z.enum(["PENDING", "APPROVED", "SUSPENDED"]) }).parse(req.body);
  const s = await prisma.sellerProfile.update({ where: { id: req.params.id }, data: d });
  await notify(s.userId, "Seller account update", `Your seller account is now ${d.status.toLowerCase()}.`);
  res.json({ ok: true });
}));

// ---- Products / inventory ----
adminRouter.get("/products", h(async (_req, res) => {
  res.json({ items: await prisma.product.findMany({ orderBy: { createdAt: "desc" }, take: 300, include: { seller: { select: { storeName: true } }, category: true } }) });
}));
adminRouter.patch("/products/:id", h(async (req, res) => {
  const d = z.object({ status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(), stock: z.number().int().min(0).max(1_000_000).optional() }).parse(req.body);
  await prisma.product.update({ where: { id: req.params.id }, data: d });
  res.json({ ok: true });
}));

// ---- Orders & payments ----
adminRouter.get("/orders", h(async (_req, res) => {
  res.json({ items: await prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { user: { select: { name: true, email: true } }, payment: true } }) });
}));
adminRouter.patch("/orders/:id", h(async (req, res) => {
  const d = z.object({ status: z.enum(["PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"]).optional(), paymentStatus: z.enum(["UNPAID", "PAID", "FAILED", "REFUNDED"]).optional() }).parse(req.body);
  const order = await prisma.order.update({ where: { id: req.params.id }, data: d });
  if (d.paymentStatus) await prisma.payment.updateMany({ where: { orderId: order.id }, data: { status: d.paymentStatus } });
  if (d.status) {
    await prisma.orderEvent.create({ data: { orderId: order.id, status: d.status, note: "Updated by PEKOOC admin" } });
    await notify(order.userId, "Order update", `Your order #${order.id.slice(-8).toUpperCase()} is now ${d.status.toLowerCase()}.`);
  }
  res.json({ ok: true });
}));

// ---- Catalog structure ----
adminRouter.post("/categories", h(async (req, res) => {
  const d = z.object({ name: z.string().trim().min(2).max(60), kind: z.enum(["SHOPPING", "GIFTS"]) }).parse(req.body);
  res.status(201).json({ item: await prisma.category.create({ data: { ...d, slug: slugify(`${d.kind}-${d.name}`) } }) });
}));
adminRouter.post("/wrappings", h(async (req, res) => {
  const d = z.object({ name: z.string().trim().min(2).max(60), description: z.string().max(200).default(""), priceCents: z.number().int().min(0).max(1_000_000) }).parse(req.body);
  res.status(201).json({ item: await prisma.giftWrapping.create({ data: d }) });
}));
adminRouter.patch("/wrappings/:id", h(async (req, res) => {
  const d = z.object({ active: z.boolean().optional(), priceCents: z.number().int().min(0).max(1_000_000).optional() }).parse(req.body);
  await prisma.giftWrapping.update({ where: { id: req.params.id }, data: d });
  res.json({ ok: true });
}));

// ---- Analytics (last 30 days) ----
adminRouter.get("/analytics", h(async (_req, res) => {
  const since = new Date(Date.now() - 30 * 86400000);
  const [topSearches, zeroResults, topViews, orders, topSold] = await Promise.all([
    prisma.searchLog.groupBy({ by: ["query"], where: { createdAt: { gte: since } }, _count: { query: true }, orderBy: { _count: { query: "desc" } }, take: 10 }),
    prisma.searchLog.groupBy({ by: ["query"], where: { createdAt: { gte: since }, resultCount: 0 }, _count: { query: true }, orderBy: { _count: { query: "desc" } }, take: 10 }),
    prisma.productView.groupBy({ by: ["productId"], where: { createdAt: { gte: since } }, _count: { productId: true }, orderBy: { _count: { productId: "desc" } }, take: 10 }),
    prisma.order.findMany({ where: { createdAt: { gte: since }, status: { not: "CANCELLED" } }, select: { createdAt: true, totalCents: true } }),
    prisma.orderItem.groupBy({ by: ["productId", "title"], where: { order: { createdAt: { gte: since }, status: { not: "CANCELLED" } } }, _sum: { quantity: true }, orderBy: { _sum: { quantity: "desc" } }, take: 10 }),
  ]);
  const viewed = await prisma.product.findMany({ where: { id: { in: topViews.map((v) => v.productId) } }, select: { id: true, title: true } });
  const titles = new Map(viewed.map((p) => [p.id, p.title]));
  const daily = new Map<string, { orders: number; revenueCents: number }>();
  for (const o of orders) {
    const k = o.createdAt.toISOString().slice(0, 10);
    const cur = daily.get(k) ?? { orders: 0, revenueCents: 0 };
    daily.set(k, { orders: cur.orders + 1, revenueCents: cur.revenueCents + o.totalCents });
  }
  res.json({
    topSearches: topSearches.map((s) => ({ query: s.query, count: s._count.query })),
    zeroResultSearches: zeroResults.map((s) => ({ query: s.query, count: s._count.query })),
    topViewed: topViews.map((v) => ({ title: titles.get(v.productId) ?? "(removed)", views: v._count.productId })),
    topSold: topSold.map((s) => ({ title: s.title, units: s._sum.quantity ?? 0 })),
    daily: [...daily.entries()].sort().map(([date, v]) => ({ date, ...v })),
  });
}));
