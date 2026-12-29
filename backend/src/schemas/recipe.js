import { z } from "zod";
const text = (n) => z.string().trim().min(1).max(n);
const count = (n) => z.number().int().positive().max(n);
const list = (n, max = 50) => z.array(text(n)).min(1).max(max);
const food = text(100)
  .regex(/^[\p{L}\p{M}\d½¼¾./' -]+$/u)
  .refine((v) => /\p{L}/u.test(v) && v.split(/\s+/).length <= 8);
const foods = z.array(food).max(20);
const diet = z.enum([
  "Any",
  "Vegetarian",
  "Omnivore",
  "Vegan",
  "Eggetarian",
  "Pescatarian",
  "Jain",
]);
const cuisine = z.enum([
  "Any",
  "Indian",
  "Italian",
  "Mexican",
  "Thai",
  "Chinese",
  "Mediterranean",
  "Japanese",
  "American",
]);
const difficulty = z.enum(["Any", "Easy", "Intermediate", "Advanced"]);
const defaults = {
  diet,
  cuisine,
  exclude: foods,
  allergies: foods,
  proteins: z
    .array(
      z.enum(["Chicken", "Eggs", "Fish", "Seafood", "Mutton", "Other meats"]),
    )
    .max(6),
  goal: z.enum([
    "Any",
    "High protein",
    "Low carbohydrate",
    "High fibre",
    "Balanced",
    "Low fat",
  ]),
  minutes: count(720),
  difficulty,
  servings: count(24),
  calories: count(5000),
  protein: count(500),
};
export const settings = z
  .strictObject({
    ...defaults,
    calories: count(5000).nullable(),
    protein: count(500).nullable(),
    pantry: foods,
    expiry: z.array(z.strictObject({ item: food, day: z.iso.date() })).max(20),
    checked: z.array(text(300)).max(150),
    shopping: z.array(text(300)).max(150),
    plan: z
      .array(z.strictObject({ day: z.iso.date(), title: text(200) }))
      .max(60),
  })
  .partial();
export const generateInput = z
  .strictObject({ ...defaults })
  .partial()
  .extend({ ingredients: foods.min(1) });
export const recipe = z.strictObject({
  title: text(200),
  ingredients: list(300),
  instructions: list(1000),
  ...z
    .strictObject({
      diet,
      cuisine,
      difficulty,
      minutes: count(1440),
      servings: count(24),
      calories: count(10000),
      protein: count(1000),
    })
    .partial().shape,
});
export const modification = z
  .strictObject({
    action: z.enum([
      "Higher protein",
      "Vegetarian",
      "Vegan",
      "Quicker",
      "Budget friendly",
      "Resize",
    ]),
    servings: count(24).optional(),
  })
  .refine((v) => v.action !== "Resize" || v.servings);
export const query = z.strictObject({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  q: text(80).optional(),
  sort: z.enum(["recent", "title", "oldest"]).default("recent"),
  favorite: z.literal("true").optional(),
  diet: diet.optional(),
  cuisine: cuisine.optional(),
  difficulty: difficulty.optional(),
  ingredient: text(60).optional(),
  minutes: z.coerce.number().int().positive().max(1440).optional(),
});

export const assistantInput = z.strictObject({
  question: z.string().trim().min(1).max(600),
  recipeId: z
    .string()
    .regex(/^[a-f0-9]{24}$/)
    .optional(),
  draft: recipe.optional(),
  pantry: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
});
