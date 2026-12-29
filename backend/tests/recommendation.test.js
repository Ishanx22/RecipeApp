import { test } from "node:test";
import assert from "node:assert/strict";
import { matchIngredients } from "../src/services/recommendation.service.js";

test("matches ingredients without case or surrounding whitespace differences", () => {
  const result = matchIngredients(
    [" Eggs ", "CHEESE"],
    ["eggs", "cheese", "tomato"],
  );

  assert.deepEqual(result.matched, ["eggs", "cheese"]);
  assert.deepEqual(result.missing, ["tomato"]);
  assert.equal(result.score, 2 / 3);
});

test("deduplicates requirements and handles an empty recipe", () => {
  assert.equal(matchIngredients(["egg"], ["egg", " Egg "]).score, 1);
  assert.equal(matchIngredients(["egg"], []).score, 0);
});

test("returns zero when nothing matches", () => {
  const result = matchIngredients(["rice"], ["eggs", "cheese"]);
  assert.equal(result.score, 0);
  assert.deepEqual(result.missing, ["eggs", "cheese"]);
});

test("ranks matching recipes by score and limits results", async () => {
  const { rankRecipes } = await import(
    "../src/services/recommendation.service.js"
  );

  const recipes = [
    { title: "Omelette", ingredients: ["eggs", "cheese"] },
    { title: "Salad", ingredients: ["tomato", "cucumber"] },
    { title: "Toast", ingredients: ["bread"] },
  ];

  const results = rankRecipes(["eggs", "cheese", "tomato"], recipes, 2);

  assert.equal(results.length, 2);
  assert.equal(results[0].recipe.title, "Omelette");
  assert.equal(results[0].match.score, 1);
  assert.equal(results[1].recipe.title, "Salad");
  assert.deepEqual(results[1].match.missing, ["cucumber"]);
});

test("excludes recipes with no matching ingredients", async () => {
  const { rankRecipes } = await import(
    "../src/services/recommendation.service.js"
  );

  const results = rankRecipes(
    ["rice"],
    [{ title: "Omelette", ingredients: ["eggs"] }],
  );

  assert.deepEqual(results, []);
});

test("matches supported singular and plural aliases", () => {
  const result = matchIngredients(
    ["egg", "tomatoes"],
    ["eggs", "tomato", "cheese"],
  );

  assert.equal(result.score, 2 / 3);
  assert.deepEqual(result.missing, ["cheese"]);
});

test("matches common quantities and descriptions", () => {
  const result = matchIngredients(
    ["egg", "tomato"],
    ["2 large eggs", "1 medium tomato", "1 cup cheese"],
  );

  assert.equal(result.score, 2 / 3);
  assert.deepEqual(result.missing, ["cheese"]);
});

test("does not confuse egg with eggplant", () => {
  assert.equal(matchIngredients(["egg"], ["eggplant"]).score, 0);
});
