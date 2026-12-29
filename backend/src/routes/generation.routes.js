import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { authenticate } from "../middleware/auth.middleware.js";
import { env } from "../config/env.js";
import { createHash } from "node:crypto";
import { redis } from "../config/redis.js";

const router = Router();

const generationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many generation requests. Please try again later." }
});

const requestSchema = z.object({
  ingredients: z.array(z.string().trim().min(1).max(100)).min(1).max(20)
}).strict();

const recipeSchema = z.object({
  title: z.string().trim().min(1).max(200),
  ingredients: z.array(z.string().trim().min(1).max(300)).min(1).max(50),
  instructions: z.array(z.string().trim().min(1).max(1000)).min(1).max(50)
}).strict();

router.post("/", authenticate, generationLimiter, async (req, res) => {
  const parsed = requestSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid ingredients" });
  }

  if (!env.OPENROUTER_API_KEY) {
    return res.status(503).json({ error: "AI service is not configured" });
  }

  const digest = createHash("sha256")
    .update(JSON.stringify(parsed.data.ingredients))
    .digest("hex");
  const cacheKey = `recipegenie:generation:v1:${req.userId}:${digest}`;

  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      const cachedRecipe = recipeSchema.safeParse(JSON.parse(cached));
      if (cachedRecipe.success) {
        return res.json({ recipe: cachedRecipe.data, cached: true });
      }
    }
  } catch (error) {
    console.error("Cache read unavailable:", error.name);
  }

  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "openrouter/free",
          messages: [
            {
              role: "system",
              content: "Return only a JSON object with title (string), ingredients (array of strings), and instructions (array of strings). Suggest one recipe using the provided ingredients and basic pantry staples."
            },
            {
              role: "user",
              content: JSON.stringify({ ingredients: parsed.data.ingredients })
            }
          ]
        }),
        signal: AbortSignal.timeout(30000)
      }
    );

    if (!response.ok) {
      console.error("AI provider returned status:", response.status);
      return res.status(502).json({ error: "AI provider unavailable" });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (typeof content !== "string") {
      return res.status(502).json({ error: "Invalid AI response" });
    }

    const cleaned = content.trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");

    const recipe = recipeSchema.safeParse(JSON.parse(cleaned));

    if (!recipe.success) {
      return res.status(502).json({ error: "Invalid AI recipe format" });
    }

    try {
      await redis.set(cacheKey, JSON.stringify(recipe.data), "EX", 300);
    } catch (error) {
      console.error("Cache write unavailable:", error.name);
    }

    return res.json({ recipe: recipe.data, cached: false });
  } catch (error) {
    console.error("AI generation failed:", error.name);
    return res.status(502).json({ error: "Recipe generation failed" });
  }
});

export default router;
