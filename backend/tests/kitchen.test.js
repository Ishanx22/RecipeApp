import { test, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";
import { randomBytes } from "node:crypto";
import app from "../src/app.js";
import { connectDatabase } from "../src/config/database.js";
import { User } from "../src/models/user.model.js";
import { Recipe } from "../src/models/recipe.model.js";
import { provide } from "../src/services/provider.js";
import { generator, validateResult } from "../src/services/generation.js";
import { rankRecipes } from "../src/services/recommendation.service.js";
const meal = {
  title: "Pilaf",
  ingredients: ["rice"],
  instructions: ["Steam rice"],
  diet: "Vegan",
  minutes: 25,
  cuisine: "Indian",
  difficulty: "Easy",
};
const users = [];
const original = globalThis.fetch;
after(async () => {
  globalThis.fetch = original;
  if (mongoose.connection.readyState === 1) {
    await Recipe.deleteMany({ owner: { $in: users } });
    await User.deleteMany({ _id: { $in: users } });
  }
  await mongoose.disconnect();
});
test("assistant owns context and turns, handles failure and clear, sharing can be revoked", async () => {
  await connectDatabase();
  const a = request.agent(app),
    b = request.agent(app);
  for (const agent of [a, b]) {
    const result = await agent
      .post("/api/auth/register")
      .send({
        username: "chef" + randomBytes(5).toString("hex"),
        password: randomBytes(12).toString("hex"),
      })
      .expect(201);
    users.push(result.body.user.id);
  }
  await request(app)
    .post("/api/assistant")
    .send({ question: "Hi" })
    .expect(401);
  await a
    .patch("/api/auth/me")
    .send({
      diet: "Vegan",
      allergies: ["peanuts"],

      goal: "High fibre",
    })
    .expect(200);
  assert.equal(
    (await a.get("/api/auth/me")).body.user.settings.goal,
    "High fibre",
  );
  const recipeId = (await a.post("/api/recipes").send(meal).expect(201)).body
    .recipe._id;
  assert.equal(
    (
      await a.get(
        "/api/recipes?ingredient=rice&minutes=25&diet=Vegetarian&difficulty=Easy&cuisine=Indian",
      )
    ).body.total,
    1,
  );
  assert.equal((await a.get("/api/recipes?ingredient=egg")).body.total, 0);
  const question = "Can I make this with my pantry?";
  await b
    .post("/api/assistant")
    .send({ question, recipeId, pantry: ["rice", "peas"], servings: 3 })
    .expect(404);
  await a
    .post("/api/assistant")
    .send({ question, owner: users[1] })
    .expect(400);
  globalThis.fetch = async () => new Response(null, { status: 400 });
  await a.post("/api/assistant").send({ question }).expect(502);
  assert.equal((await a.get("/api/assistant")).body.turns.length, 0);
  const local = await a
    .post("/api/assistant")
    .send({ question: "Suggest meals from my saved recipes" })
    .expect(200);
  assert.match(local.body.turn.answer, /Pilaf/);
  let context;
  globalThis.fetch = async (_, opts) => {
    context = JSON.parse(JSON.parse(opts.body).messages[1].content);
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              answer: "Use peas.",
              suggestion: "Quicker",
            }),
          },
        },
      ],
    });
  };
  const answer = await a
    .post("/api/assistant")
    .send({ question, recipeId, pantry: ["rice", "peas"], servings: 3 })
    .expect(200);
  assert.equal(answer.body.turn.suggestion, "Quicker");
  assert.equal(context.active.requestedServings, 3);
  assert.equal(context.active.title, "Pilaf");
  assert.deepEqual(context.ingredients, ["rice", "peas"]);
  assert.equal(context.preferences.diet, "Vegan");
  assert.equal(context.history.length, 0);
  assert.equal((await b.get("/api/assistant")).body.turns.length, 0);
  await a
    .post("/api/assistant")
    .send({
      question,
      draft: { ...meal, instructions: ["Use a different method."] },
    })
    .expect(200);
  assert.equal(context.history.length, 0);
  await a.post("/api/assistant").send({ question, recipeId }).expect(200);
  assert.equal(context.history.length, 1);
  await a
    .patch("/api/auth/me")
    .send({ unrecognized: ["rice"] })
    .expect(400);
  await a.get("/api/recipes/invalid-id").expect(400);
  await b.delete("/api/assistant").expect(204);
  assert.equal((await a.get("/api/assistant")).body.turns.length, 4);
  await a.delete("/api/assistant").expect(204);
  assert.equal((await a.get("/api/assistant")).body.turns.length, 0);
  const url = "/api/share/" + recipeId;
  await b.post(url).send({ enabled: true }).expect(404);
  const token = (await a.post(url).send({ enabled: true }).expect(200)).body
    .share;
  assert.equal(
    (await a.get("/api/recipes/" + recipeId)).body.recipe.share,
    token,
  );
  const share = "/api/share/" + token;
  const data = (await request(app).get(share).expect(200)).body.recipe;
  assert.deepEqual(data, meal);
  await a.post(url).send({ enabled: false }).expect(200);
  await request(app).get(share).expect(404);
});
test("diet checks cover animal products, roots, allergies and eggplant", () => {
  for (const [diet, name] of [
    ["Vegan", "cheddar cheese"],
    ["Vegetarian", "grilled salmon"],
    ["Eggetarian", "chicken stock"],
    ["Pescatarian", "mutton"],
    ["Jain", "garlic paste"],
    ["Omnivore", "peanut oil"],
  ]) {
    const row = { ...meal, diet, ingredients: [name, "rice"] },
      prefs = { diet, allergies: ["peanuts"] };
    assert.throws(() => validateResult(row, prefs));
    assert.equal(rankRecipes(["rice"], [row], 5, prefs).length, 0);
  }
  for (const [diet, name] of [
    ["Omnivore", "grilled chicken"],
    ["Eggetarian", "eggs"],
    ["Pescatarian", "fish"],
    ["Vegetarian", "eggplant"],
  ])
    assert.ok(validateResult({ ...meal, diet, ingredients: [name] }, { diet }));
});
test("timeout retries with a free fallback and client cancellation stops retries", async () => {
  const models = [];
  await provide(
    {},
    {
      wait: async () => {},
      send: async (_, opts) => {
        models.push(JSON.parse(opts.body).model);
        if (models.length === 1) throw new DOMException("slow", "TimeoutError");
        return Response.json({
          choices: [{ message: { content: JSON.stringify(meal) } }],
        });
      },
    },
  );
  assert.deepEqual(models, ["openrouter/free", "openrouter/free"]);
  const c = new AbortController();
  c.abort();
  await assert.rejects(
    provide({}, { signal: c.signal, send: () => assert.fail() }),
    { status: 499 },
  );
});
test("one cancelled subscriber does not abort a shared generation", async () => {
  const g = generator(
    async (_, opts) => {
      await new Promise((r) => setTimeout(r, 10));
      assert.ok(!opts.signal.aborted);
      return meal;
    },
    { get: async () => null, set: async () => {} },
  );
  const c = new AbortController(),
    first = g.generate("a", {}, c.signal),
    second = g.generate("a", {});
  c.abort();
  await assert.rejects(first, { status: 499 });
  assert.equal((await second).recipe.title, "Pilaf");
});
