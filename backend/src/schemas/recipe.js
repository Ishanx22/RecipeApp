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
export function proteinOptions(diet) {
  const plant = ["Tofu", "Lentils", "Chickpeas"];
  if (diet === "Vegan") return plant;
  const veggie = [...plant, "Paneer"];
  if (["Vegetarian", "Jain"].includes(diet)) return veggie;
  if (diet === "Eggetarian") return [...veggie, "Eggs"];
  if (diet === "Pescatarian") return [...veggie, "Fish", "Seafood", "Eggs"];
  return [
    ...veggie,
    "Chicken",
    "Eggs",
    "Fish",
    "Seafood",
    "Mutton",
    "Other meats",
  ];
}
export function preferences(raw = {}) {
  const data = Object.fromEntries(
    Object.keys(defaults)
      .filter((k) => raw[k] != null)
      .map((k) => [k, raw[k]]),
  );
  if (data.proteins)
    data.proteins = data.proteins.filter((x) =>
      proteinOptions(data.diet).includes(x),
    );
  return data;
}
const defaults = {
  diet,
  cuisine,
  exclude: foods,
  allergies: foods,
  proteins: z.array(z.enum(proteinOptions("Any"))).max(10),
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
  })
  .partial();
export const generateInput = z
  .strictObject({ ...defaults })
  .partial()
  .extend({
    ingredients: foods.min(1),
    calories: count(5000).nullable().optional(),
    protein: count(500).nullable().optional(),
  });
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
export const actions = [
  "Higher protein",
  "Vegetarian",
  "Vegan",
  "Quicker",
  "Budget friendly",
  "Resize",
];
export const modification = z
  .strictObject({
    action: z.enum(actions),
    preferences: settings.optional(),
    draft: recipe.optional(),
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
  servings: count(24).optional(),
  preferences: settings.optional(),
  pantry: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
});
