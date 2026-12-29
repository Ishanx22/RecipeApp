import { randomBytes } from "node:crypto";
Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: "5001",
  APP_ORIGIN: "http://localhost:5173",
  MONGO_URI: "mongodb://127.0.0.1:27018/rg_test",
  REDIS_URL: "redis://127.0.0.1:6380",
  JWT_SECRET: randomBytes(32).toString("hex"),
  OPENROUTER_API_KEY: "mock",
});
