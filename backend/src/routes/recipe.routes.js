import { compatible } from "../services/diet.js";
import { Router } from "express";
import { fields } from "../services/recipe.js";
import { z } from "zod";
import { authenticate } from "../middleware/auth.middleware.js";
import { Recipe } from "../models/recipe.model.js";
import { User } from "../models/user.model.js";
import { recipe, query } from "../schemas/recipe.js";
import { rankRecipes } from "../services/recommendation.service.js";
const router = Router();
router.use(authenticate);
const scope = (req) => ({
  owner: req.userId,
  _id: z
    .string()
    .regex(/^[a-f0-9]{24}$/i)
    .parse(req.params.id),
});
const publicFields = "-owner -fingerprint -search";
router.post("/", async (req, res) => {
  const data = fields(req.body);
  const doc = await Recipe.create({ ...data, owner: req.userId });
  res.status(201).json({
    recipe: { ...recipe.parse(req.body), _id: doc.id, favorite: false },
  });
});
router.get("/", async (req, res) => {
  const {
    page,
    limit,
    q,
    sort,
    favorite,
    diet,
    ingredient,
    minutes,
    difficulty,
    cuisine,
  } = query.parse(req.query);
  const filter = { owner: req.userId };
  if (q)
    filter.search = {
      $regex: "^" + q.toLowerCase().replace(/[.*+?^${()|[\]\\]/g, "\\$&"),
    };
  if (favorite) filter.favorite = true;
  if (diet && diet !== "Any") filter.diet = { $in: compatible[diet] ?? [diet] };
  if (cuisine && cuisine !== "Any") filter.cuisine = cuisine;
  if (difficulty && difficulty !== "Any") filter.difficulty = difficulty;
  if (minutes) filter.minutes = { $lte: minutes };
  if (ingredient)
    filter.ingredients = {
      $regex:
        "\\b" + ingredient.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "s?\\b",
      $options: "i",
    };
  const dir = sort === "oldest" ? 1 : -1;
  const order =
    sort === "title" ? { search: 1, _id: 1 } : { createdAt: dir, _id: dir };
  const [recipes, total] = await Promise.all([
    Recipe.find(filter)
      .sort(order)
      .skip((page - 1) * limit)
      .limit(limit)
      .select(publicFields + " -instructions")
      .lean(),
    Recipe.countDocuments(filter),
  ]);
  res.json({ recipes, total, page, limit });
});
router.post("/recommendations", async (req, res) => {
  const { ingredients } = z
    .strictObject({
      ingredients: z.array(z.string().trim().min(1).max(300)).min(1).max(20),
    })
    .parse(req.body);
  const [items, user] = await Promise.all([
    Recipe.find({ owner: req.userId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(100)
      .select(publicFields + " -instructions")
      .lean(),
    User.findById(req.userId).select("settings").lean(),
  ]);
  res.json({
    recommendations: rankRecipes(ingredients, items, 5, user?.settings),
  });
});
function send(res, item) {
  if (!item) return res.status(404).json({ error: "Recipe not found" });
  res.json({ recipe: item });
}
router.get("/dashboard", async (req, res) => {
  const owner = req.userId;
  const [total, favorites, user] = await Promise.all([
    Recipe.countDocuments({ owner }),
    Recipe.find({ owner, favorite: true })
      .sort({ createdAt: -1 })
      .limit(5)
      .select("title")
      .lean(),
    User.findById(owner).select("+generated").lean(),
  ]);
  res.json({ total, favorites, generated: user?.generated ?? [] });
});
router.get("/:id", async (req, res) =>
  send(
    res,
    await Recipe.findOne(scope(req))
      .select(publicFields + " +share")
      .lean(),
  ),
);
router.patch("/:id", async (req, res) => {
  const update =
    req.body?.favorite !== undefined
      ? z.strictObject({ favorite: z.boolean() }).parse(req.body)
      : fields(req.body);
  send(
    res,
    await Recipe.findOneAndUpdate(
      scope(req),
      {
        $set: update,
        ...(update.title
          ? {
              $unset: {
                ...(!update.diet ? { diet: 1 } : {}),
                ...(!update.calories ? { calories: 1 } : {}),
                ...(!update.protein ? { protein: 1 } : {}),
              },
            }
          : {}),
      },
      { returnDocument: "after" },
    )
      .select(publicFields)
      .lean(),
  );
});
router.delete("/:id", async (req, res) => {
  if (!(await Recipe.findOneAndDelete(scope(req)))) return send(res, null);
  res.status(204).end();
});
export default router;
