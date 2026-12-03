import { RequestHandler, Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { h, HttpError, slugify, suffix } from "../lib/http";
import { requireRole } from "../middleware/auth";
import { notify } from "../lib/notify";

export const sellerRouter = Router();
sellerRouter.use(requireRole("SELLER"));

// Loads the seller profile; write operations additionally require admin approval.
const loadSeller: RequestHandler = h(async (req, res, next) => {
  const seller = await prisma.sellerProfile.findUnique({ where: { userId: req.user!.id } });
  if (!seller) throw new HttpError(403, "No seller profile");
  res.locals.seller = seller;
  next();
});
const approvedOnly: RequestHandler = (_req, res, next) =>
  res.locals.seller.status === "APPROVED" ? next() : next(new HttpError(403, "Your seller account is not approved yet"));
sellerRouter.use(loadSeller);

sellerRouter.get("/me", (_req, res) => res.json({ seller: res.locals.seller }));

const httpsUrl = z.string().url().max(500).refine((u) => u.startsWith("https://"), "Image URL must use https");
const productSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(1).max(5000),
  priceCents: z.number().int().min(1).max(100_000_000),
  stock: z.number().int().min(0).max(1_000_000),
  categoryId: z.string().min(1),
  imageUrl: httpsUrl.nullable().optional(),
  tags: z.array(z.string().trim().toLowerCase().max(30)).max(10).default([]),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
});

sellerRouter.get("/products", h(async (_req, res) => {
  res.json({ items: await prisma.product.findMany({ where: { sellerId: res.locals.seller.id }, orderBy: { createdAt: "desc" }, include: { category: true } }) });
}));

sellerRouter.post("/products", approvedOnly, h(async (req, res) => {
  const d = productSchema.parse(req.body);
  if (!(await prisma.category.findUnique({ where: { id: d.categoryId } }))) throw new HttpError(400, "Unknown category");
  const item = await prisma.product.create({ data: { ...d, sellerId: res.locals.seller.id, slug: `${slugify(d.title)}-${suffix()}` } });
  res.status(201).json({ item });
}));

sellerRouter.patch("/products/:id", approvedOnly, h(async (req, res) => {
  const d = productSchema.partial().parse(req.body);
  const r = await prisma.product.updateMany({ where: { id: req.params.id, sellerId: res.locals.seller.id }, data: d });
  if (r.count === 0) throw new HttpError(404, "Product not found");
  res.json({ ok: true });
}));

sellerRouter.get("/orders", h(async (_req, res) => {
  const items = await prisma.orderItem.findMany({
    where: { sellerId: res.locals.seller.id },
    orderBy: { order: { createdAt: "desc" } },
    take: 200,
    include: { order: { select: { id: true, createdAt: true, shipName: true, shipPhone: true, shipAddress: true, shipCity: true, shipCountry: true, paymentMethod: true, paymentStatus: true, giftBox: { select: { cardMessage: true, recipientName: true } } } } },
  });
  res.json({ items });
}));

sellerRouter.patch("/order-items/:id/status", approvedOnly, h(async (req, res) => {
  const { status } = z.object({ status: z.enum(["CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"]) }).parse(req.body);
  const item = await prisma.orderItem.findFirst({ where: { id: req.params.id, sellerId: res.locals.seller.id }, include: { order: true } });
  if (!item) throw new HttpError(404, "Order item not found");
  if (item.status === "CANCELLED") throw new HttpError(400, "Item was cancelled");
  await prisma.orderItem.update({ where: { id: item.id }, data: { status } });
  await prisma.orderEvent.create({ data: { orderId: item.orderId, status, note: `${item.title}: ${status.toLowerCase()} by ${res.locals.seller.storeName}` } });
  await notify(item.order.userId, "Order update", `"${item.title}" is now ${status.toLowerCase()}.`);
  res.json({ ok: true });
}));

sellerRouter.get("/stats", h(async (_req, res) => {
  const sellerId = res.locals.seller.id;
  const [agg, products, lowStock] = await Promise.all([
    prisma.orderItem.findMany({ where: { sellerId, status: { not: "CANCELLED" } }, select: { unitPriceCents: true, quantity: true } }),
    prisma.product.count({ where: { sellerId, status: "ACTIVE" } }),
    prisma.product.count({ where: { sellerId, status: "ACTIVE", stock: { lte: 5 } } }),
  ]);
  res.json({
    revenueCents: agg.reduce((s, i) => s + i.unitPriceCents * i.quantity, 0),
    unitsSold: agg.reduce((s, i) => s + i.quantity, 0),
    activeProducts: products,
    lowStock,
  });
}));
