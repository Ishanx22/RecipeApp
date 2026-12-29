import { createHash } from "node:crypto";
import { redis } from "../config/redis.js";
import { env } from "../config/env.js";
import { recipe } from "../schemas/recipe.js";
import { provide, ProviderError } from "./provider.js";
import { normalize } from "./recommendation.service.js";
const canonical = (list) =>
  [
    ...new Set(list.map((v) => v.trim().toLowerCase().replace(/\s+/g, " "))),
  ].sort();
export function validateResult(raw, input) {
  const result = recipe.safeParse(raw);
  if (!result.success) throw new ProviderError("Invalid AI recipe format");
  const requested =
    input.action === "Vegetarian" || input.action === "Vegan"
      ? input.action
      : input.diet;
  const names = new Set(result.data.ingredients.map(normalize));
  const animal = ["chicken", "fish", "beef", "bacon", "pork", "lamb", "shrimp"];
  const restricted =
    requested === "Vegan"
      ? [
          ...animal,
          "milk",
          "eggs",
          "cheese",
          "butter",
          "cream",
          "paneer",
          "yogurt",
          "honey",
        ]
      : requested === "Vegetarian"
        ? animal
        : [];
  if (
    // Personalized generation requires at least one exact normalized pantry match.
    (input.servings &&
      input.ingredients?.length &&
      !input.ingredients.some((x) => names.has(normalize(x)))) ||
    restricted.some((x) => names.has(x)) ||
    (input.action === "Quicker" &&
      input.original?.minutes &&
      !(raw.minutes < input.original.minutes)) ||
    input.exclude?.some((x) => names.has(normalize(x))) ||
    (requested &&
      requested !== "Any" &&
      requested !== raw.diet &&
      !(requested === "Vegetarian" && raw.diet === "Vegan")) ||
    (input.servings && input.servings !== raw.servings) ||
    (input.minutes && !(raw.minutes <= input.minutes))
  )
    throw new ProviderError("Recipe missed a constraint. Try again.");
  return result.data;
}
export function generator(provider = provide, cache = redis) {
  const active = new Map();
  const stats = { hits: 0, misses: 0, joined: 0, errors: 0 };
  async function run(key, input) {
    try {
      const value = await cache.get(key);
      if (value) {
        const item = validateResult(JSON.parse(value), input);
        stats.hits++;
        return { recipe: item, cached: true };
      }
    } catch {
      stats.errors++;
    }
    stats.misses++;
    const item = validateResult(await provider(input), input);
    try {
      await cache.set(key, JSON.stringify(item), "EX", env.CACHE_TTL);
    } catch {
      stats.errors++;
    }
    return { recipe: item, cached: false };
  }
  function generate(owner, data) {
    const input = { ...data };
    for (const field of ["ingredients", "exclude"])
      if (input[field]) input[field] = canonical(input[field]);
    const key =
      "rg:v5:" +
      owner +
      ":" +
      createHash("sha256")
        .update(JSON.stringify([env.AI_MODEL, input]))
        .digest("hex");
    if (active.has(key)) {
      stats.joined++;
      return active.get(key);
    }
    const task = run(key, input).finally(() => active.delete(key));
    active.set(key, task);
    return task;
  }
  return { generate, stats };
}
export const generation = generator();
