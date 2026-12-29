import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { authenticate } from "../middleware/auth.middleware.js";
import { generateInput, modification } from "../schemas/recipe.js";
import { generation } from "../services/generation.js";
import { Recipe } from "../models/recipe.model.js";
import { User } from "../models/user.model.js";
const router = Router();
router.use(
  authenticate,
  rateLimit({
    windowMs: 900000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many generation requests. Please try again later." },
  }),
);
router.post("/", async (req, res) =>
  res.json(
    await generation.generate(req.userId, generateInput.parse(req.body)),
  ),
);
router.post("/:id", async (req, res) => {
  const _id = z
    .string()
    .regex(/^[a-f0-9]{24}$/i)
    .parse(req.params.id);
  const changes = modification.parse(req.body);
  const original = await Recipe.findOne({ _id, owner: req.userId })
    .select("title ingredients instructions minutes servings diet -_id")
    .lean();
  if (!original) return res.status(404).json({ error: "Recipe not found" });
  const user = await User.findById(req.userId).select("settings").lean();
  res.json(
    await generation.generate(req.userId, {
      original,
      ...changes,
      diet: user?.settings?.diet ?? "Any",
      exclude: user?.settings?.exclude ?? [],
    }),
  );
});
export default router;
