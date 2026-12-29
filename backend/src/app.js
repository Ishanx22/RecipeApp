import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";
import { checkDatabase } from "./config/database.js";
import { checkRedis } from "./config/redis.js";
import authRoutes from "./routes/auth.routes.js";
import recipeRoutes from "./routes/recipe.routes.js";
import generationRoutes from "./routes/generation.routes.js";

const app = express();

app.disable("x-powered-by");
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { ZodError } from "zod";
import { ProviderError } from "./services/provider.js";
import { rateLimit } from "express-rate-limit";
if (env.TRUST_PROXY_HOPS) app.set("trust proxy", env.TRUST_PROXY_HOPS);
app.use((req, res, next) => {
  const id = randomUUID(),
    start = performance.now();
  res.set("X-Request-Id", id);
  res.once("finish", () => {
    if (env.NODE_ENV !== "test")
      console.log(
        JSON.stringify({
          id,
          method: req.method,
          status: res.statusCode,
          ms: Math.round(performance.now() - start),
        }),
      );
  });
  next();
});
app.use(helmet());
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      ((req.headers.origin && req.headers.origin !== env.APP_ORIGIN) ||
        req.headers["sec-fetch-site"] === "cross-site")
    )
      return res.status(403).json({ error: "Origin rejected" });
    next();
  },
  rateLimit({
    windowMs: 60000,
    limit: 180,
    message: { error: "Too many requests" },
  }),
);
app.use(
  cors({
    origin: env.APP_ORIGIN,
    credentials: true,
  }),
);
app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());

app.get("/health", (req, res) => {
  res.json({ service: "Recipe Genie", status: "ok" });
});

app.get("/health/ready", async (req, res) => {
  const [mongo, redis] = await Promise.all([checkDatabase(), checkRedis()]);

  // MongoDB is required; Redis is an optional cache.
  const status = !mongo ? "unavailable" : redis ? "ready" : "degraded";

  res.status(mongo ? 200 : 503).json({
    service: "Recipe Genie",
    status,
    dependencies: {
      mongodb: mongo ? "connected" : "disconnected",
      redis: redis ? "connected" : "disconnected",
    },
  });
});

import assistant from "./routes/assistant.routes.js";
import sharing from "./routes/sharing.js";
import photos from "./routes/photos.js";
app.use("/api/photos", photos);
app.use("/api/assistant", assistant);
app.use("/api/share", sharing);
app.use("/api/auth", authRoutes);
app.use("/api/recipes", recipeRoutes);
app.use("/api/generate", generationRoutes);

app.use("/api", (req, res) =>
  res.status(404).json({ error: "Unknown endpoint" }),
);
const root = fileURLToPath(new URL("../public/", import.meta.url));
if (existsSync(root + "index.html")) {
  app.use(express.static(root));
  app.get("/{*path}", (req, res) => res.sendFile(root + "index.html"));
}
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ProviderError) {
    if (err.retryAfter) res.set("Retry-After", String(err.retryAfter));
    return res.status(err.status).json({ error: err.message });
  }
  if (err.code === 11000)
    return res.status(409).json({ error: "Recipe already saved" });
  if (err instanceof ZodError || [400, 413, 415].includes(err.status))
    return res
      .status(err.status ?? 400)
      .json({ error: "Invalid request", field: err.issues?.[0]?.path[0] });
  res.status(500).json({ error: "Server error" });
});
export default app;
