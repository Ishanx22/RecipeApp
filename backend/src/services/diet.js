// Conservative English rules supplement model labels. They cannot certify safety.
export const compatible = {
  Vegetarian: ["Vegetarian", "Vegan", "Jain"],
  Vegan: ["Vegan"],
  Eggetarian: ["Eggetarian", "Vegetarian", "Vegan", "Jain"],
  Pescatarian: ["Pescatarian", "Eggetarian", "Vegetarian", "Vegan", "Jain"],
  Jain: ["Jain"],
};
const meat =
  /\b(chickens?|turkey|goat|duck|poultry|meats?|beef|pork|bacon|ham|lamb|mutton|veal|salami|sausages?|gelatin|lard|pepperoni|venison)\b/i;
const fish =
  /\b(fish|seafood|shellfish|tuna|salmon|shrimp|prawns?|cod|crabs?|lobsters?|sardines?|anchovies|anchovy|oysters?|mussels?|squid|tilapia|trout|bonito|pomfret|rohu)\b/i;
const egg = /\b(eggs?|mayonnaise|mayo|yolks?)\b/i;
const dairy =
  /\b(milk|butter|cream|ghee|curd|paneer|yog[hu]+rt|cheese|cheddar|mozzarella|parmesan|whey|casein|honey|buttermilk|feta)\b/i;
const roots =
  /\b(garlic|onions?|potato(?:es)?|ginger|beets?|beetroot|carrots?|radish(?:es)?|shallots?|leeks?|mushrooms?|turnips?|yams?|scallions?)\b/i;
const terms = {
  milk: dairy,
  shellfish: fish,
  dairy,
  eggs: egg,
  egg,
  fish,
  seafood: fish,
  meat,
  nuts: /\b(nuts?|peanuts?|almonds?|cashews?|walnuts?|pistachios?|hazelnuts?)\b/i,
  gluten: /\b(wheat|flour|barley|rye|bread|semolina|pasta|gluten)\b/i,
};
export function conflicts(lines, prefs = {}) {
  const diet = prefs.diet;
  const text = lines
    .join(" ")
    .toLowerCase()
    .replace(/[^\p{L}\d]+/gu, " ");
  const clean = text.replace(
    /\b(coconut|almond|soy|oat|cashew|peanut|plant|vegan|sunflower) (milk|cream|butter|cheese|yogurt)\b/g,
    "",
  );
  if (
    compatible[diet] &&
    (meat.test(clean) ||
      (diet !== "Pescatarian" && fish.test(clean)) ||
      (!["Eggetarian", "Pescatarian"].includes(diet) && egg.test(clean)) ||
      (diet === "Vegan" && dairy.test(clean)) ||
      (diet === "Jain" && roots.test(clean)))
  )
    return true;
  return [...(prefs.exclude ?? []), ...(prefs.allergies ?? [])].some((v) => {
    const term = v
      .toLowerCase()
      .replace(/[^\p{L}\d]+/gu, " ")
      .trim();
    if (Object.hasOwn(terms, term) && terms[term].test(text)) return true;
    const base = term.replace(/s$/, "");
    return (
      !!term &&
      [
        term,
        base,
        term.endsWith("oes") ? term.slice(0, -2) : term,
        term + "s",
        term + "es",
      ].some((t) => t && (" " + text + " ").includes(" " + t + " "))
    );
  });
}
export function allowed(recipe, prefs) {
  const labels = compatible[prefs.diet];
  return (
    (!labels || labels.includes(recipe.diet)) &&
    !conflicts(recipe.ingredients, prefs)
  );
}
