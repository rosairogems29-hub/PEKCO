import path from "path";
import fs from "fs";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env, allowedOrigins } from "./config/env";
import { authenticate } from "./middleware/auth";
import { originCheck } from "./middleware/security";
import { errorHandler } from "./middleware/error";
import { authRouter } from "./routes/auth";
import { catalogRouter } from "./routes/catalog";
import { accountRouter } from "./routes/account";
import { ordersRouter } from "./routes/orders";
import { sellerRouter } from "./routes/seller";
import { adminRouter } from "./routes/admin";
import { giftsRouter } from "./routes/gifts";
import { startReminderJob } from "./jobs/reminders";

const app = express();
app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: { directives: { ...helmet.contentSecurityPolicy.getDefaultDirectives(), "img-src": ["'self'", "data:", "https:"] } },
}));
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api", originCheck, authenticate);
app.use("/api", catalogRouter);
app.use("/api/auth", authRouter);
app.use("/api/account", accountRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/seller", sellerRouter);
app.use("/api/admin", adminRouter);
app.use("/api/gifts", giftsRouter);
app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));

// Serve the built React app (single-service deployment)
const clientDist = path.resolve(__dirname, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: "1h", index: false }));
  app.get("*", (_req, res) => res.sendFile(path.join(clientDist, "index.html")));
}

app.use(errorHandler);
app.listen(env.PORT, () => {
  console.log(`PEKOOC server listening on :${env.PORT} (${env.NODE_ENV})`);
  startReminderJob();
});
