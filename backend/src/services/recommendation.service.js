import { allowed, conflicts } from "./diet.js";
const aliases = new Map(
  Object.entries({
    egg: "eggs",
    tomatoes: "tomato",
    onions: "onion",
    potatoes: "potato",
    aubergine: "eggplant",
    brinjal: "eggplant",
    capsicum: "bell pepper",
    chickpeas: "chickpea",
    garbanzo: "chickpea",
    yoghurt: "yogurt",
    cilantro: "coriander",
  }),
);
export function normalize(value) {
  const name = value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^(?:\d+\s+)?(?:\d+(?:[./]\d+)?[½¼¾]?|[½¼¾])\s*/, "")
    .replace(
      /^(?:(?:cups?|tbsp|tablespoons?|tsp|teaspoons?|grams?|g|kg|ml|litres?|oz|lbs?|pieces?|cloves?|of|large|medium|small|fresh|diced|chopped|minced)\.?\s+)+/,
      "",
    )
    .split(",")[0]
    .trim();
  return aliases.get(name) ?? name;
}
const unique = (items) => new Set(items.map(normalize).filter(Boolean));
function compare(have, required) {
  const need = unique(required),
    matched = [],
    missing = [];
  for (const name of need) (have.has(name) ? matched : missing).push(name);
  return {
    matched,
    missing,
    score: need.size ? matched.length / need.size : 0,
  };
}
export const matchIngredients = (available, required) =>
  compare(unique(available), required);
const swaps = new Map(
  Object.entries({
    butter: "Olive oil adds richness for sautéing.",
    milk: "Unsweetened oat milk adds body to sauces.",
    cream: "Coconut milk adds richness with a sweeter finish.",
    lemon: "A splash of vinegar provides acidity.",
    yogurt: "Unsweetened soy yogurt adds tang and creaminess.",
    eggs: "For binding in baking, try ground flax soaked in water.",
    paneer: "Firm tofu holds its shape in curries.",
    chicken: "Chickpeas add protein and texture in stews.",
    rice: "Quinoa makes a fluffy grain base.",
    cheese: "Nutritional yeast adds a savoury finish without melting.",
    onion: "Leeks add a gentler aromatic base.",
    tomato: "Canned tomatoes add acidity to cooked sauces.",
  }),
);
export function rankRecipes(available, recipes, limit = 5, prefs = {}) {
  const have = unique(available),
    excluded = unique(prefs.exclude ?? []);
  const expiring = unique(
    (prefs.expiry ?? [])
      .filter(({ day }) => {
        const delta = Date.parse(day) - Date.now();
        return delta >= -86400000 && delta <= 3 * 86400000;
      })
      .map((x) => x.item),
  );
  const candidates = [];
  for (const recipe of recipes) {
    const match = compare(have, recipe.ingredients);
    if (
      !match.matched.length ||
      match.missing.concat(match.matched).some((x) => excluded.has(x))
    )
      continue;
    if (!allowed(recipe, prefs)) continue;
    const reasons = [
      match.matched.length + " on hand",
      match.missing.length + " missing",
    ];
    let points = 100 * match.score - Math.min(10, match.missing.length);
    const urgent = match.matched.filter((x) => expiring.has(x));
    if (urgent.length) {
      points += 8;
      reasons.push("Use soon: " + urgent.join(", "));
    }
    if (recipe.favorite) {
      points += 4;
      reasons.push("Favourite");
    }
    if (
      prefs.cuisine &&
      prefs.cuisine !== "Any" &&
      recipe.cuisine === prefs.cuisine
    ) {
      points += 5;
      reasons.push(recipe.cuisine);
    }
    if (recipe.minutes <= prefs.minutes) {
      points += 6;
      reasons.push("Within time budget");
    }
    const swapsForMissing = match.missing
      .filter((x) => swaps.has(x) && !conflicts([swaps.get(x)], prefs))
      .map((x) => x + " → " + swaps.get(x));
    candidates.push({
      recipe,
      match,
      reasons,
      points,
      substitutions: swapsForMissing,
    });
  }
  return candidates
    .sort(
      (a, b) =>
        b.points - a.points ||
        a.recipe.title.localeCompare(b.recipe.title, "en") ||
        String(a.recipe._id).localeCompare(String(b.recipe._id)),
    )
    .slice(0, limit);
}
