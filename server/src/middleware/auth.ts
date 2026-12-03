import jwt from "jsonwebtoken";
import { RequestHandler } from "express";
import { Role } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { h, HttpError } from "../lib/http";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: { id: string; role: Role };
    }
  }
}

export const COOKIE = "pekooc_token";
export const signToken = (userId: string) => jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: "7d" });

/** Reads the httpOnly cookie, re-checks the user in the DB (so role changes / disabling apply immediately). */
export const authenticate: RequestHandler = h(async (req, _res, next) => {
  const token = req.cookies?.[COOKIE];
  if (token) {
    try {
      const p = jwt.verify(token, env.JWT_SECRET) as { sub: string };
      const u = await prisma.user.findUnique({ where: { id: p.sub }, select: { id: true, role: true, disabled: true } });
      if (u && !u.disabled) req.user = { id: u.id, role: u.role };
    } catch {
      /* invalid token => anonymous */
    }
  }
  next();
});

export const requireAuth: RequestHandler = (req, _res, next) =>
  req.user ? next() : next(new HttpError(401, "Authentication required"));

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, "Authentication required"));
    return roles.includes(req.user.role) ? next() : next(new HttpError(403, "Forbidden"));
  };
