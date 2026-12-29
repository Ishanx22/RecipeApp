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
app.use(helmet());
app.use(cors({
  origin: env.APP_ORIGIN,
  credentials: true
}));
app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());

app.get("/health", (req, res) => {
  res.json({ service: "Recipe Genie", status: "ok" });
});

app.get("/health/ready", async (req, res) => {
  const [mongo, redis] = await Promise.all([
    checkDatabase(),
    checkRedis()
  ]);

  // MongoDB is required; Redis is an optional cache.
  const status = !mongo ? "unavailable" : redis ? "ready" : "degraded";

  res.status(mongo ? 200 : 503).json({
    service: "Recipe Genie",
    status,
    dependencies: {
      mongodb: mongo ? "connected" : "disconnected",
      redis: redis ? "connected" : "disconnected"
    }
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/recipes", recipeRoutes);
app.use("/api/generate", generationRoutes);

app.use((err, req, res, next) => {
  console.error("Request failed:", err.name);
  if (res.headersSent) return next(err);
  const status = err.status === 400 || err.status === 413
    ? err.status
    : 500;
  res.status(status).json({ error: status === 500 ? "Server error" : "Invalid request" });
});

export default app;
