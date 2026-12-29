import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535),
  MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
  AI_MODEL: z
    .string()
    .regex(/^(openrouter\/free|[a-zA-Z0-9._/-]+:free)$/)
    .default("openrouter/free"),
  CACHE_TTL: z.coerce.number().int().min(1).max(86400).default(300),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(3).default(0),
  REDIS_URL: z
    .string()
    .regex(/^rediss?:\/\//)
    .optional(),
  APP_ORIGIN: z
    .string()
    .url()
    .transform((value) => new URL(value).origin),
  JWT_SECRET: z.string().regex(/^[a-fA-F0-9]{64}$/),
  OPENROUTER_API_KEY: z.string().default(""),
});

const parsed = schema.safeParse(process.env);

if (
  parsed.success &&
  (!/^https?:/.test(parsed.data.APP_ORIGIN) ||
    (parsed.data.NODE_ENV === "production" &&
      !parsed.data.APP_ORIGIN.startsWith("https://")))
) {
  console.error("Invalid APP_ORIGIN protocol");
  process.exit(1);
}
if (!parsed.success) {
  console.error(
    "Invalid environment:",
    parsed.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  );

  process.exit(1);
}

export const env = parsed.data;
