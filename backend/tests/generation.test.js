import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test, after } from "node:test";
import mongoose from "mongoose";
import request from "supertest";

// The provider is mocked, so the test never needs a real API key.
process.env.OPENROUTER_API_KEY = "test-key-not-a-real-secret";

const { default: app } = await import("../src/app.js");
const { connectDatabase } = await import("../src/config/database.js");
const { User } = await import("../src/models/user.model.js");
const { Recipe } = await import("../src/models/recipe.model.js");
const { redis } = await import("../src/config/redis.js");

const username = `ai_test_${randomBytes(5).toString("hex")}`;
const secondUsername = `ai_test_${randomBytes(5).toString("hex")}`;
const originalFetch = globalThis.fetch;

after(async () => {
  globalThis.fetch = originalFetch;
  redis.disconnect();

  if (mongoose.connection.readyState === 1) {
    const users = await User.find({
      username: { $in: [username, secondUsername] },
    }).select("_id");

    await Recipe.deleteMany({ owner: { $in: users.map((user) => user._id) } });
    await User.deleteMany({ username: { $in: [username, secondUsername] } });
  }

  await mongoose.disconnect();
});

test("generation validates input and handles malformed AI output", async () => {
  await connectDatabase();
  await User.init();

  const agent = request.agent(app);

  await request(app)
    .post("/api/generate")
    .send({ ingredients: ["eggs"] })
    .expect(401);

  await agent
    .post("/api/auth/register")
    .send({ username, password: "test-password-123" })
    .expect(201);

  await agent.post("/api/generate").send({ ingredients: [] }).expect(400);

  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      choices: [{ message: { content: "not valid JSON" } }],
    }),
  });

  const response = await agent
    .post("/api/generate")
    .send({ ingredients: ["eggs"] })
    .expect(502);

  assert.equal(response.body.error, "Recipe generation failed");

  globalThis.fetch = async () => ({
    ok: false,
    status: 503,
  });

  const providerFailure = await agent
    .post("/api/generate")
    .send({ ingredients: ["provider-error-test"] })
    .expect(502);

  assert.equal(providerFailure.body.error, "AI provider unavailable");

  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      choices: [
        {
          message: { content: JSON.stringify({ title: "Incomplete recipe" }) },
        },
      ],
    }),
  });

  const invalidShape = await agent
    .post("/api/generate")
    .send({ ingredients: ["invalid-shape-test"] })
    .expect(502);

  assert.equal(invalidShape.body.error, "Invalid AI recipe format");

  let attempts = 0;
  const target = {
    ingredients: ["chicken"],
    protein: 30,
    calories: 600,
    minutes: 30,
    servings: 2,
    diet: "Omnivore",
  };
  globalThis.fetch = async (_, options) => {
    const payload = JSON.parse(options.body);
    attempts++;
    const recipe = {
      title: "Chicken",
      ingredients: ["300 g chicken breast"],
      instructions: ["Roast."],
      diet: "Omnivore",
      servings: 2,
      minutes: 25,
      protein: attempts === 1 ? 19 : 32,
      calories: 400,
    };
    assert.equal(
      JSON.parse(payload.messages[1].content).protein,
      attempts <= 2 ? 30 : 40,
    );
    if (attempts === 2) assert.equal(payload.model, "openrouter/free");
    return Response.json({
      choices: [{ message: { content: JSON.stringify(recipe) } }],
    });
  };
  for (const bad of [
    { ...target, calories: 100 },
    { ...target, diet: "Vegan" },
  ])
    await agent.post("/api/generate").send(bad).expect(422);
  assert.equal(attempts, 0);
  const recovered = await agent.post("/api/generate").send(target).expect(200);
  assert.equal(recovered.body.recipe.protein, 32);
  assert.equal(
    (await agent.post("/api/generate").send(target)).body.cached,
    true,
  );
  assert.equal(attempts, 2);
  const rejected = await agent
    .post("/api/generate")
    .send({ ...target, protein: 40 })
    .expect(422);
  assert.equal(rejected.body.code, "protein");
  assert.equal(attempts, 4);
  await agent.post("/api/unknown").send({}).expect(404);
  let providerCalls = 0;
  globalThis.fetch = async () => {
    providerCalls++;
    return {
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: "Test recipe",
                ingredients: ["eggs"],
                instructions: ["Cook the eggs."],
              }),
            },
          },
        ],
      }),
    };
  };

  const ingredients = ["eggs", `cache-test-${randomBytes(5).toString("hex")}`];

  const first = await agent
    .post("/api/generate")
    .send({ ingredients })
    .expect(200);

  const second = await agent
    .post("/api/generate")
    .send({ ingredients })
    .expect(200);

  const saved = await agent
    .post("/api/recipes")
    .send(first.body.recipe)
    .expect(201);

  const savedRecipes = await agent.get("/api/recipes").expect(200);
  assert.ok(
    savedRecipes.body.recipes.some(
      (recipe) =>
        recipe._id === saved.body.recipe._id &&
        recipe.title === first.body.recipe.title,
    ),
  );

  assert.equal(first.body.cached, false);
  assert.equal(second.body.cached, true);
  assert.equal(providerCalls, 1);
  assert.deepEqual(second.body.recipe, first.body.recipe);

  const secondAgent = request.agent(app);
  await secondAgent
    .post("/api/auth/register")
    .send({ username: secondUsername, password: "test-password-123" })
    .expect(201);

  const otherUserResult = await secondAgent
    .post("/api/generate")
    .send({ ingredients })
    .expect(200);

  assert.equal(otherUserResult.body.cached, false);
  assert.equal(providerCalls, 2);

  const originalGet = redis.get;
  const originalSet = redis.set;

  try {
    redis.get = async () => {
      throw new Error("Simulated Redis read failure");
    };
    redis.set = async () => {
      throw new Error("Simulated Redis write failure");
    };

    const fallback = await agent
      .post("/api/generate")
      .send({ ingredients: ["eggs", "fallback-test"] })
      .expect(200);

    assert.equal(fallback.body.cached, false);
    assert.equal(providerCalls, 3);
    assert.equal(fallback.body.recipe.title, "Test recipe");
  } finally {
    redis.get = originalGet;
    redis.set = originalSet;
  }
});
