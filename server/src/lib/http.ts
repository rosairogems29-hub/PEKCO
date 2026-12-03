import { NextFunction, Request, Response } from "express";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type AsyncFn = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;
/** Wrap async handlers so rejections reach the error middleware. */
export const h = (fn: AsyncFn) => (req: Request, res: Response, next: NextFunction) => {
  fn(req, res, next).catch(next);
};

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "item";
export const suffix = () => Math.random().toString(36).slice(2, 8);
