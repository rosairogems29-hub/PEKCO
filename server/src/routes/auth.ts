import { Response, Router } from "express";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { env } from "../config/env";
import { h, HttpError } from "../lib/http";
import { COOKIE, requireAuth, signToken } from "../middleware/auth";

export const authRouter = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

const userSelect = { id: true, name: true, email: true, role: true, phone: true } as const;
const password = z.string().min(10, "Password must be at least 10 characters").max(128);
const base = {
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password,
  phone: z.string().trim().max(30).optional(),
};

const setCookie = (res: Response, userId: string) =>
  res.cookie(COOKIE, signToken(userId), {
    httpOnly: true,
    secure: env.NODE_ENV === "production" || env.COOKIE_SAMESITE === "none",
    sameSite: env.COOKIE_SAMESITE,
    maxAge: 7 * 24 * 3600 * 1000,
    path: "/",
  });

authRouter.post("/register", limiter, h(async (req, res) => {
  const d = z.object(base).parse(req.body);
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw new HttpError(409, "Email already registered");
  const user = await prisma.user.create({
    data: { name: d.name, email: d.email, phone: d.phone, passwordHash: await bcrypt.hash(d.password, 12) },
    select: userSelect,
  });
  setCookie(res, user.id);
  res.status(201).json({ user });
}));

authRouter.post("/register-seller", limiter, h(async (req, res) => {
  const d = z.object({ ...base, storeName: z.string().trim().min(2).max(80), description: z.string().trim().max(500).default("") }).parse(req.body);
  if (await prisma.user.findUnique({ where: { email: d.email } })) throw new HttpError(409, "Email already registered");
  const user = await prisma.user.create({
    data: {
      name: d.name, email: d.email, phone: d.phone, role: "SELLER",
      passwordHash: await bcrypt.hash(d.password, 12),
      seller: { create: { storeName: d.storeName, description: d.description } }, // status PENDING until admin approval
    },
    select: userSelect,
  });
  setCookie(res, user.id);
  res.status(201).json({ user });
}));

const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", 12);
authRouter.post("/login", limiter, h(async (req, res) => {
  const d = z.object({ email: z.string().trim().email().toLowerCase(), password: z.string().min(1).max(128) }).parse(req.body);
  const u = await prisma.user.findUnique({ where: { email: d.email } });
  const ok = await bcrypt.compare(d.password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !ok || u.disabled) throw new HttpError(401, "Invalid email or password");
  setCookie(res, u.id);
  res.json({ user: { id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone } });
}));

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE, { path: "/" });
  res.json({ ok: true });
});

authRouter.get("/me", h(async (req, res) => {
  if (!req.user) return res.json({ user: null });
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: userSelect });
  res.json({ user });
}));

authRouter.patch("/me", requireAuth, h(async (req, res) => {
  const d = z.object({ name: base.name.optional(), phone: z.string().trim().max(30).nullable().optional() }).parse(req.body);
  const user = await prisma.user.update({ where: { id: req.user!.id }, data: d, select: userSelect });
  res.json({ user });
}));

authRouter.post("/me/password", requireAuth, limiter, h(async (req, res) => {
  const d = z.object({ current: z.string().min(1).max(128), next: password }).parse(req.body);
  const u = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (!(await bcrypt.compare(d.current, u.passwordHash))) throw new HttpError(400, "Current password is incorrect");
  await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(d.next, 12) } });
  res.json({ ok: true });
}));
