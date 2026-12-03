import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { h, HttpError } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { productInclude } from "./catalog";

export const accountRouter = Router();
accountRouter.use(requireAuth);

// ---- Wishlist ----
accountRouter.get("/wishlist", h(async (req, res) => {
  const rows = await prisma.wishlistItem.findMany({
    where: { userId: req.user!.id, product: { status: "ACTIVE" } },
    include: { product: { include: productInclude } },
    orderBy: { createdAt: "desc" },
  });
  res.json({ items: rows.map((r) => r.product) });
}));
accountRouter.post("/wishlist/:productId", h(async (req, res) => {
  const product = await prisma.product.findFirst({ where: { id: req.params.productId, status: "ACTIVE" } });
  if (!product) throw new HttpError(404, "Product not found");
  await prisma.wishlistItem.upsert({
    where: { userId_productId: { userId: req.user!.id, productId: product.id } },
    create: { userId: req.user!.id, productId: product.id },
    update: {},
  });
  res.status(201).json({ ok: true });
}));
accountRouter.delete("/wishlist/:productId", h(async (req, res) => {
  await prisma.wishlistItem.deleteMany({ where: { userId: req.user!.id, productId: req.params.productId } });
  res.json({ ok: true });
}));

// ---- Gift reminders (birthdays / anniversaries) ----
const reminderSchema = z.object({
  title: z.string().trim().min(2).max(100),
  recipientName: z.string().trim().max(80).optional(),
  date: z.coerce.date(),
  type: z.enum(["BIRTHDAY", "ANNIVERSARY", "OTHER"]).default("BIRTHDAY"),
  remindDaysBefore: z.number().int().min(0).max(60).default(7),
});
accountRouter.get("/reminders", h(async (req, res) => {
  res.json({ items: await prisma.reminder.findMany({ where: { userId: req.user!.id }, orderBy: { date: "asc" } }) });
}));
accountRouter.post("/reminders", h(async (req, res) => {
  const d = reminderSchema.parse(req.body);
  const count = await prisma.reminder.count({ where: { userId: req.user!.id } });
  if (count >= 100) throw new HttpError(400, "Reminder limit reached");
  res.status(201).json({ item: await prisma.reminder.create({ data: { ...d, userId: req.user!.id } }) });
}));
accountRouter.delete("/reminders/:id", h(async (req, res) => {
  await prisma.reminder.deleteMany({ where: { id: req.params.id, userId: req.user!.id } });
  res.json({ ok: true });
}));

// ---- Notifications ----
accountRouter.get("/notifications", h(async (req, res) => {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.notification.count({ where: { userId: req.user!.id, read: false } }),
  ]);
  res.json({ items, unread });
}));
accountRouter.post("/notifications/read-all", h(async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user!.id, read: false }, data: { read: true } });
  res.json({ ok: true });
}));
