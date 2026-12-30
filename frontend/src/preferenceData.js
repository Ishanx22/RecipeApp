export const diets = [
  "Any",
  "Omnivore",
  "Vegetarian",
  "Vegan",
  "Eggetarian",
  "Pescatarian",
  "Jain",
];
export const cuisines = [
  "Any",
  "Indian",
  "Italian",
  "Mexican",
  "Thai",
  "Chinese",
  "Mediterranean",
  "Japanese",
  "American",
];
export const levels = ["Any", "Easy", "Intermediate", "Advanced"];
export const goals = [
  "Any",
  "High protein",
  "Low carbohydrate",
  "High fibre",
  "Balanced",
  "Low fat",
];
export const nameOf = (x) =>
  x === "Any"
    ? "No preference"
    : x === "Omnivore"
      ? "Non-vegetarian / Omnivore"
      : x;
export function permitted(diet) {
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
export function defaults(s) {
  return {
    diet: s.diet || "Any",
    cuisine: s.cuisine || "Any",
    difficulty: s.difficulty || "Any",
    goal: s.goal || "Any",
    minutes: s.minutes || 30,
    servings: s.servings || 2,
    protein: s.protein || "",
    calories: s.calories || "",
    exclude: s.exclude?.join(", ") || "",
    allergies: s.allergies?.join(", ") || "",
    proteins: s.proteins || [],
  };
}
export function parsePreferences(data) {
  const result = { ...data };
  for (const key of ["calories", "protein", "minutes", "servings"])
    result[key] = data[key] ? Number(data[key]) : null;
  for (const key of ["allergies", "exclude"])
    result[key] = data[key]
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  return result;
}
