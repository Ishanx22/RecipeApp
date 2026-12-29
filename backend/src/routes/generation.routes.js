import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { authenticate } from "../middleware/auth.middleware.js";
import { generateInput, modification } from "../schemas/recipe.js";
import { generation } from "../services/generation.js";
import { Recipe } from "../models/recipe.model.js";
import { User } from "../models/user.model.js";
import { disconnectSignal } from "../services/request.js";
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
async function generate(req, res, input) {
  const result = await generation.generate(
    req.userId,
    input,
    disconnectSignal(res),
  );
  if (!result.cached && !res.destroyed)
    await User.updateOne(
      { _id: req.userId },
      { $push: { generated: { $each: [result.recipe], $slice: -4 } } },
    );
  res.json(result);
}
router.post("/", async (req, res) =>
  generate(req, res, generateInput.parse(req.body)),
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
  await generate(req, res, {
    original,
    ...changes,
    diet:
      changes.action === "Vegan" || changes.action === "Vegetarian"
        ? changes.action
        : (user?.settings?.diet ?? original.diet ?? "Any"),
    exclude: user?.settings?.exclude ?? [],
    allergies: user?.settings?.allergies ?? [],
  });
});
export default router;
