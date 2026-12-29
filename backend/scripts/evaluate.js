import "../tests/setup.js";
import { validateResult } from "../src/services/generation.js";
import { matchIngredients } from "../src/services/recommendation.service.js";
import { recipe } from "../src/schemas/recipe.js";
const input = {
  ingredients: ["rice", "tomato"],
  diet: "Vegan",
  servings: 2,
  exclude: ["peanuts"],
};
const base = {
  title: "Tomato rice",
  diet: "Vegan",
  servings: 2,
  ingredients: ["1 cup rice", "2 tomatoes"],
  instructions: ["Cook together."],
};
const fixtures = [
  base,
  { ...base, ingredients: ["rice", "milk"] },
  { ...base, ingredients: ["peanuts", "rice"] },
  { ...base, diet: "Vegetarian" },
  { ...base, ingredients: ["bread"] },
  {},
];
let valid = 0,
  overlap = 0,
  accepted = 0;
for (const row of fixtures) {
  if (!recipe.safeParse(row).success) continue;
  valid++;
  if (matchIngredients(input.ingredients, row.ingredients).matched.length)
    overlap++;
  try {
    validateResult(row, input);
    accepted++;
  } catch (err) {
    if (![422, 502].includes(err.status)) throw err;
  }
}
console.log({ fixtures: fixtures.length, valid, overlap, accepted });
