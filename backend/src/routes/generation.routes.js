import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { authenticate } from "../middleware/auth.middleware.js";
import { generateInput, modification, preferences } from "../schemas/recipe.js";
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
  res.json(result);
}
router.post("/", async (req, res) => {
  const data = generateInput.parse(req.body);
  const user = await User.findById(req.userId).select("settings").lean();
  return generate(req, res, {
    ...preferences({ ...user?.settings, ...data }),
    ingredients: data.ingredients,
  });
});
router.post("/:id", async (req, res) => {
  const {
    draft,
    preferences: overrides,
    ...changes
  } = modification.parse(req.body);
  const original =
    req.params.id === "draft"
      ? draft
      : await Recipe.findOne({
          _id: z
            .string()
            .regex(/^[a-f0-9]{24}$/i)
            .parse(req.params.id),
          owner: req.userId,
        })
          .select("title ingredients instructions minutes servings diet -_id")
          .lean();
  if (!original) return res.status(404).json({ error: "Recipe not found" });
  const user = await User.findById(req.userId).select("settings").lean();
  const prefs = preferences({ ...user?.settings, ...overrides });
  const diet = ["Vegan", "Vegetarian"].includes(changes.action)
    ? changes.action
    : (prefs.diet ?? original.diet ?? "Any");
  await generate(req, res, {
    original,
    ...changes,
    ...preferences({
      diet,
      exclude: prefs.exclude,
      allergies: prefs.allergies,
      proteins: prefs.proteins,
      goal: prefs.goal,
      calories: prefs.calories,
      protein: prefs.protein,
    }),
  });
});
export default router;
