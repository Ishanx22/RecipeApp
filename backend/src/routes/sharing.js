import { randomBytes } from "node:crypto";
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { Recipe } from "../models/recipe.model.js";
import { z } from "zod";
const router = Router();
router.get("/:token", async (req, res) => {
  const share = z
    .string()
    .regex(/^[a-f0-9]{48}$/)
    .parse(req.params.token);
  const recipe = await Recipe.findOne({ share })
    .select(
      "title instructions ingredients servings minutes cuisine difficulty diet -_id",
    )
    .lean();
  if (!recipe)
    return res.status(404).json({ error: "This link is no longer available." });
  res.json({ recipe });
});
router.post("/:id", authenticate, async (req, res) => {
  const _id = z
    .string()
    .regex(/^[a-f0-9]{24}$/)
    .parse(req.params.id);
  const { enabled } = z.strictObject({ enabled: z.boolean() }).parse(req.body);
  const share = enabled ? randomBytes(24).toString("hex") : null;
  const result = await Recipe.updateOne(
    { owner: req.userId, _id },
    enabled ? { $set: { share } } : { $unset: { share: 1 } },
  );
  if (!result.matchedCount)
    return res.status(404).json({ error: "Recipe not found" });
  res.json({ share });
});
export default router;
