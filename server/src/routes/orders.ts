import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { env } from "../config/env";
import { h, HttpError } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { resolveProvider } from "../lib/payments";
import { notify, notifyMany } from "../lib/notify";

export const ordersRouter = Router();
ordersRouter.use(requireAuth);

const checkoutSchema = z.object({
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(20) })).min(1).max(50),
  shipping: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(5).max(30),
    address: z.string().trim().min(5).max(200),
    city: z.string().trim().min(2).max(80),
    country: z.string().trim().min(2).max(60),
    postalCode: z.string().trim().max(20).optional(),
  }),
  paymentMethod: z.enum(["COD", "ONLINE"]),
  giftBox: z.object({
    wrappingId: z.string().optional(),
    ribbonColor: z.string().max(20).optional(),
    recipientName: z.string().trim().max(80).optional(),
    cardMessage: z.string().trim().max(500).optional(),
  }).optional(),
});

const orderInclude = {
  items: true,
  events: { orderBy: { createdAt: "asc" as const } },
  payment: true,
  giftBox: { include: { wrapping: true } },
};

ordersRouter.post("/", h(async (req, res) => {
  const d = checkoutSchema.parse(req.body);
  const { provider } = resolveProvider(d.paymentMethod);

  // merge duplicate lines
  const qty = new Map<string, number>();
  for (const i of d.items) qty.set(i.productId, (qty.get(i.productId) ?? 0) + i.quantity);
  const ids = [...qty.keys()];

  const { order, sellerUserIds } = await prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({
      where: { id: { in: ids }, status: "ACTIVE", seller: { status: "APPROVED" } },
      include: { seller: { select: { userId: true } } },
    });
    if (products.length !== ids.length) throw new HttpError(400, "One or more products are no longer available");

    let total = 0;
    const lines = [];
    for (const p of products) {
      const q = qty.get(p.id)!;
      // atomic stock decrement: fails if stock is insufficient
      const r = await tx.product.updateMany({ where: { id: p.id, stock: { gte: q } }, data: { stock: { decrement: q } } });
      if (r.count === 0) throw new HttpError(409, `Not enough stock for "${p.title}"`);
      total += p.priceCents * q; // price always taken from the DB, never from the client
      lines.push({ productId: p.id, sellerId: p.sellerId, title: p.title, unitPriceCents: p.priceCents, quantity: q });
    }

    let wrappingId: string | undefined;
    if (d.giftBox?.wrappingId) {
      const w = await tx.giftWrapping.findFirst({ where: { id: d.giftBox.wrappingId, active: true } });
      if (!w) throw new HttpError(400, "Selected gift wrapping is unavailable");
      wrappingId = w.id;
      total += w.priceCents;
    }

    const order = await tx.order.create({
      data: {
        userId: req.user!.id,
        paymentMethod: d.paymentMethod,
        totalCents: total,
        currency: env.CURRENCY,
        shipName: d.shipping.name, shipPhone: d.shipping.phone, shipAddress: d.shipping.address,
        shipCity: d.shipping.city, shipCountry: d.shipping.country, shipPostalCode: d.shipping.postalCode,
        items: { create: lines },
        events: { create: { status: "PENDING", note: "Order placed" } },
        payment: { create: { provider, amountCents: total } },
        ...(d.giftBox && {
          giftBox: { create: { wrappingId, ribbonColor: d.giftBox.ribbonColor, recipientName: d.giftBox.recipientName, cardMessage: d.giftBox.cardMessage } },
        }),
      },
      include: orderInclude,
    });
    return { order, sellerUserIds: products.map((p) => p.seller.userId) };
  });

  await notify(req.user!.id, "Order placed", `Your order #${order.id.slice(-8).toUpperCase()} was received.`);
  await notifyMany(sellerUserIds, "New order", `You have a new order #${order.id.slice(-8).toUpperCase()}.`);
  res.status(201).json({ order });
}));

ordersRouter.get("/", h(async (req, res) => {
  res.json({ items: await prisma.order.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: "desc" }, include: { items: true }, take: 100 }) });
}));

ordersRouter.get("/:id", h(async (req, res) => {
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, ...(req.user!.role === "ADMIN" ? {} : { userId: req.user!.id }) },
    include: orderInclude,
  });
  if (!order) throw new HttpError(404, "Order not found");
  res.json({ order });
}));

ordersRouter.post("/:id/cancel", h(async (req, res) => {
  await prisma.$transaction(async (tx) => {
    const o = await tx.order.findFirst({ where: { id: req.params.id, userId: req.user!.id }, include: { items: true } });
    if (!o) throw new HttpError(404, "Order not found");
    if (!["PENDING", "CONFIRMED"].includes(o.status)) throw new HttpError(400, "This order can no longer be cancelled");
    for (const i of o.items) await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
    await tx.orderItem.updateMany({ where: { orderId: o.id }, data: { status: "CANCELLED" } });
    await tx.order.update({ where: { id: o.id }, data: { status: "CANCELLED" } });
    await tx.orderEvent.create({ data: { orderId: o.id, status: "CANCELLED", note: "Cancelled by customer" } });
  });
  res.json({ ok: true });
}));
