import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/auth.middleware.js";
import { Recipe } from "../models/recipe.model.js";
import { rankRecipes } from "../services/recommendation.service.js";

const router = Router();

const recipeSchema = z.object({
  title: z.string().trim().min(1).max(200),
  ingredients: z.array(z.string().trim().min(1).max(300)).min(1).max(50),
  instructions: z.array(z.string().trim().min(1).max(1000)).min(1).max(50)
}).strict();

router.use(authenticate);
router.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.post("/", async (req, res) => {
  const parsed = recipeSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid recipe data" });
  }

  const recipe = await Recipe.create({
    ...parsed.data,
    owner: req.userId
  });

  return res.status(201).json({ recipe });
});

router.get("/", async (req, res) => {
  const querySchema = z.object({
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  }).strict();

  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid pagination parameters" });
  }

  const { page, limit } = parsed.data;
  const filter = { owner: req.userId };

  const [recipes, total] = await Promise.all([
    Recipe.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select("-owner")
      .lean(),
    Recipe.countDocuments(filter)
  ]);

  return res.json({ recipes, page, limit, total });
});


const recommendationSchema = z.object({
  ingredients: z.array(z.string().trim().min(1).max(300)).min(1).max(20)
}).strict();

router.post("/recommendations", async (req, res) => {
  const parsed = recommendationSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid ingredients" });
  }

  const recipes = await Recipe.find({ owner: req.userId })
    .sort({ createdAt: -1 })
    .limit(100)
    .select("title ingredients instructions createdAt")
    .lean();

  const recommendations = rankRecipes(parsed.data.ingredients, recipes, 5);

  return res.json({ recommendations });
});


router.delete("/:id", async (req, res) => {
  const { id } = req.params;

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ error: "Invalid recipe ID" });
  }

  const deleted = await Recipe.findOneAndDelete({
    _id: id,
    owner: req.userId
  });

  if (!deleted) {
    return res.status(404).json({ error: "Recipe not found" });
  }

  return res.status(204).end();
});

export default router;
