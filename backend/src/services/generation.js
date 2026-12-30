import { allowed, conflicts } from "./diet.js";
import { subscribe } from "./request.js";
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
function constraint(code, message) {
  throw new ProviderError(message, 422, undefined, code);
}
function checkRequest(input) {
  if (input.protein && input.calories && input.protein * 4 > input.calories)
    constraint(
      "nutrition_conflict",
      "The protein target alone exceeds your calorie limit. Raise the calories or lower the minimum protein per serving.",
    );
  if (
    input.ingredients?.length &&
    input.ingredients.every((x) => conflicts([x], input))
  )
    constraint(
      "ingredient_conflict",
      "None of these ingredients appear to fit your diet and exclusions. Add a compatible ingredient and try again.",
    );
}
export function validateResult(raw, input) {
  const result = recipe.safeParse(raw);
  if (!result.success)
    throw new ProviderError(
      "Invalid AI recipe format",
      502,
      undefined,
      "invalid_output",
    );
  const r = result.data;
  if (r.title.length > 100 || /[()]/.test(r.title))
    throw new ProviderError(
      "Malformed recipe title",
      502,
      undefined,
      "invalid_output",
    );
  const prefs = {
    ...input,
    diet: ["Vegan", "Vegetarian"].includes(input.action)
      ? input.action
      : input.diet,
  };
  if (!allowed(r, prefs) || conflicts(r.instructions, prefs))
    constraint(
      "diet",
      "I couldn’t find a recipe that passed your diet and exclusion checks. Try different ingredients.",
    );
  const names = r.ingredients.map((line) =>
    normalize(line.replace(/\([^)]*\)/g, " ").trim()),
  );
  // Keep word boundaries so egg never matches eggplant. Allow cuts and preparation descriptors.
  if (
    input.ingredients?.length &&
    !input.ingredients.some((x) => {
      const term = normalize(x);
      return (
        term &&
        names.some((name) => (" " + name + " ").includes(" " + term + " "))
      );
    })
  )
    constraint(
      "ingredients",
      "I couldn’t match the recipe to your ingredients. Try shorter ingredient names or add another ingredient.",
    );
  if (
    (input.minutes && !(r.minutes <= input.minutes)) ||
    (input.action === "Quicker" &&
      input.original?.minutes &&
      !(r.minutes < input.original.minutes))
  )
    constraint(
      "time",
      "I couldn’t fit this recipe into the cooking time. Allow more time or try simpler ingredients.",
    );
  if (input.servings && r.servings !== input.servings)
    constraint(
      "servings",
      "I couldn’t verify the requested serving count. Try again or adjust the portions.",
    );
  if (r.protein && r.calories && r.protein * 4 > r.calories)
    throw new ProviderError(
      "Inconsistent nutrition estimates",
      502,
      undefined,
      "invalid_output",
    );
  if (input.protein && !(r.protein >= input.protein))
    constraint(
      "protein",
      "I couldn’t verify enough protein per serving. Add a protein source that fits your diet or lower the minimum in Recipe preferences.",
    );
  if (input.calories && !(r.calories <= input.calories))
    constraint(
      "calories",
      "I couldn’t verify a recipe within your calorie limit. Try different ingredients or raise the limit in Recipe preferences.",
    );
  return r;
}
export function generator(provider = provide, cache = redis) {
  const active = new Map();
  const stats = { hits: 0, misses: 0, joined: 0, errors: 0 };
  async function run(key, input, signal) {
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
    const item = validateResult(
      await provider(input, {
        signal,
        validate: (value) => validateResult(value, input),
      }),
      input,
    );
    try {
      await cache.set(key, JSON.stringify(item), "EX", env.CACHE_TTL);
    } catch {
      stats.errors++;
    }
    return { recipe: item, cached: false };
  }
  function generate(owner, data, signal) {
    const input = { ...data };
    checkRequest(input);
    for (const field of ["ingredients", "exclude", "allergies", "proteins"])
      if (input[field]) input[field] = canonical(input[field]);
    const key =
      "rg:v7:" +
      owner +
      ":" +
      createHash("sha256")
        .update(JSON.stringify([env.AI_MODEL, input]))
        .digest("hex");
    let entry = active.get(key);
    if (entry && !entry.controller.signal.aborted) stats.joined++;
    else {
      entry = { count: 0, controller: new AbortController(), finished: false };
      entry.promise = run(key, input, entry.controller.signal).finally(() => {
        entry.finished = true;
        if (active.get(key) === entry) active.delete(key);
      });
      active.set(key, entry);
    }
    return subscribe(entry, signal);
  }
  return { generate, stats };
}
export const generation = generator();
