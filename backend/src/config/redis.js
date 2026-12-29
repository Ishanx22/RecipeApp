import { Redis } from "ioredis";
import { env } from "./env.js";

export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  connectTimeout: 3000,
  commandTimeout: 3000
});

redis.on("error", error => {
  console.error("Redis connection issue:", error.name);
});

export async function checkRedis() {
  try {
    return await redis.ping() === "PONG";
  } catch {
    return false;
  }
}
