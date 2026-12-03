import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { env } from "../config/env";
import { h, HttpError } from "../lib/http";

export const catalogRouter = Router();

export const productInclude = {
  category: { select: { id: true, name: true, slug: true, kind: true } },
  seller: { select: { storeName: true } },
} as const;

catalogRouter.get("/config", (_req, res) => res.json({ currency: env.CURRENCY, aiConfigured: Boolean(env.ANTHROPIC_API_KEY) }));

catalogRouter.get("/categories", h(async (_req, res) => {
  res.json({ items: await prisma.category.findMany({ orderBy: [{ kind: "asc" }, { name: "asc" }] }) });
}));

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(80).optional(),
  kind: z.enum(["SHOPPING", "GIFTS"]).optional(),
  min: z.coerce.number().int().min(0).optional(),
  max: z.coerce.number().int().min(0).optional(),
  sort: z.enum(["new", "price_asc", "price_desc"]).default("new"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});

catalogRouter.get("/products", h(async (req, res) => {
  const q = listQuery.parse(req.query);
  const where = {
    status: "ACTIVE" as const,
    seller: { status: "APPROVED" as const },
    ...(q.q && {
      OR: [
        { title: { contains: q.q, mode: "insensitive" as const } },
        { description: { contains: q.q, mode: "insensitive" as const } },
        { tags: { has: q.q.toLowerCase() } },
      ],
    }),
    ...((q.category || q.kind) && { category: { ...(q.category && { slug: q.category }), ...(q.kind && { kind: q.kind }) } }),
    ...((q.min !== undefined || q.max !== undefined) && { priceCents: { ...(q.min !== undefined && { gte: q.min }), ...(q.max !== undefined && { lte: q.max }) } }),
  };
  const orderBy = q.sort === "price_asc" ? { priceCents: "asc" as const } : q.sort === "price_desc" ? { priceCents: "desc" as const } : { createdAt: "desc" as const };
  const [total, items] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({ where, orderBy, skip: (q.page - 1) * q.pageSize, take: q.pageSize, include: productInclude }),
  ]);
  if (q.q && q.page === 1) {
    prisma.searchLog.create({ data: { query: q.q.toLowerCase(), resultCount: total, userId: req.user?.id } }).catch(() => undefined);
  }
  res.json({ items, total, page: q.page, pageSize: q.pageSize });
}));

catalogRouter.get("/products/:slug", h(async (req, res) => {
  const p = await prisma.product.findFirst({
    where: { slug: req.params.slug, status: "ACTIVE", seller: { status: "APPROVED" } },
    include: productInclude,
  });
  if (!p) throw new HttpError(404, "Product not found");
  prisma.productView.create({ data: { productId: p.id } }).catch(() => undefined);
  res.json({ product: p });
}));
