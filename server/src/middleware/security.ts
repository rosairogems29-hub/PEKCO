import { RequestHandler } from "express";
import { allowedOrigins } from "../config/env";
import { HttpError } from "../lib/http";

/** CSRF defence in depth (cookies are also SameSite): reject state-changing requests from unknown origins. */
export const originCheck: RequestHandler = (req, _res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && !allowedOrigins.includes(origin)) return next(new HttpError(403, "Origin not allowed"));
  next();
};
