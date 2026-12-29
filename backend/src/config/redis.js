import { Redis } from "ioredis";
import { env } from "./env.js";

export const redis = env.REDIS_URL
  ? new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
      commandTimeout: 800,
    })
  : {
      on() {},
      disconnect() {},
      ping: async () => null,
      get: async () => null,
      set: async () => null,
    };

redis.on("error", (error) => {
  console.error("Redis connection issue:", error.name);
});

export async function checkRedis() {
  try {
    return (await redis.ping()) === "PONG";
  } catch {
    return false;
  }
}
