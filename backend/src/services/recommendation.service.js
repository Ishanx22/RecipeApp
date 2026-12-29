const aliases = new Map([
  ["egg", "eggs"],
  ["tomatoes", "tomato"],
  ["potatoes", "potato"],
  ["onions", "onion"]
]);

function normalize(ingredient) {
  let cleaned = ingredient.trim().toLowerCase().replace(/\s+/g, " ");

  // Remove a leading quantity such as "2", "1/2" or "1.5".
  cleaned = cleaned.replace(/^\d+(?:[./]\d+)?\s+/, "");

  // Remove a small, explicit set of leading units and descriptors.
  cleaned = cleaned.replace(
    /^(?:(?:cups?|tbsp|tablespoons?|tsp|teaspoons?|grams?|g|kg|ml|pieces?|large|medium|small)\s+)+/,
    ""
  );

  return aliases.get(cleaned) ?? cleaned;
}

export function matchIngredients(available, required) {
  const availableSet = new Set(available.map(normalize));

  // Deduplicate requirements after normalization.
  const requiredSet = new Set(required.map(normalize));
  const matched = [];
  const missing = [];

  for (const ingredient of requiredSet) {
    if (availableSet.has(ingredient)) {
      matched.push(ingredient);
    } else {
      missing.push(ingredient);
    }
  }

  const score = requiredSet.size === 0
    ? 0
    : matched.length / requiredSet.size;

  return { matched, missing, score };
}

export function rankRecipes(available, recipes, limit = 5) {
  return recipes
    .map(recipe => ({
      recipe,
      match: matchIngredients(available, recipe.ingredients)
    }))
    .filter(result => result.match.matched.length > 0)
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, limit);
}
