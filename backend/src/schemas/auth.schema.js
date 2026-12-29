import { z } from "zod";

const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(32)
  .regex(/^[a-z0-9_]+$/);

const password = z
  .string()
  .min(10)
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
    message: "Password exceeds bcrypt byte limit",
  });

export const registerSchema = z
  .object({
    username,
    password,
  })
  .strict();

export const loginSchema = z
  .object({
    username,
    password: z
      .string()
      .min(1)
      .refine((value) => Buffer.byteLength(value, "utf8") <= 72),
  })
  .strict();
