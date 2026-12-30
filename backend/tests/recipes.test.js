import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test, after } from "node:test";
import mongoose from "mongoose";
import request from "supertest";

import app from "../src/app.js";
import { connectDatabase } from "../src/config/database.js";
import { User } from "../src/models/user.model.js";
import { Recipe } from "../src/models/recipe.model.js";

const suffix = randomBytes(6).toString("hex");
const usernames = [`test_a_${suffix}`, `test_b_${suffix}`];
const password = "test-password-123";
const userIds = [];

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await Recipe.deleteMany({ owner: { $in: userIds } });
    await User.deleteMany({ username: { $in: usernames } });
  }
  await mongoose.disconnect();
});

test("recipes require login and are isolated by owner", async () => {
  await connectDatabase();
  await User.init();

  const first = request.agent(app);
  const second = request.agent(app);

  await request(app).get("/api/recipes").expect(401);

  for (const [agent, username] of [
    [first, usernames[0]],
    [second, usernames[1]],
  ]) {
    const response = await agent
      .post("/api/auth/register")
      .send({ username, password })
      .expect(201);

    userIds.push(response.body.user.id);
  }

  await first.post("/api/recipes").send({ title: "Incomplete" }).expect(400);

  await first
    .post("/api/recipes")
    .send({
      title: "Test omelette",
      ingredients: ["eggs", "cheese"],
      instructions: ["Mix and cook."],
    })
    .expect(201);

  const firstList = await first.get("/api/recipes").expect(200);
  const secondList = await second.get("/api/recipes").expect(200);

  assert.equal(firstList.body.recipes.length, 1);
  assert.equal(firstList.body.recipes[0].title, "Test omelette");
  assert.equal(secondList.body.recipes.length, 0);

  await request(app)
    .post("/api/recipes/recommendations")
    .send({ ingredients: ["eggs"] })
    .expect(401);

  await first
    .post("/api/recipes/recommendations")
    .send({ ingredients: [] })
    .expect(400);

  const firstRecommendations = await first
    .post("/api/recipes/recommendations")
    .send({ ingredients: ["eggs", "cheese"] })
    .expect(200);

  assert.equal(firstRecommendations.body.recommendations.length, 1);
  assert.equal(
    firstRecommendations.body.recommendations[0].recipe.title,
    "Test omelette",
  );
  assert.equal(firstRecommendations.body.recommendations[0].match.score, 1);

  const secondRecommendations = await second
    .post("/api/recipes/recommendations")
    .send({ ingredients: ["eggs", "cheese"] })
    .expect(200);

  assert.deepEqual(secondRecommendations.body.recommendations, []);

  for (const title of ["Test salad", "Test toast"]) {
    await first
      .post("/api/recipes")
      .send({
        title,
        ingredients: ["bread"],
        instructions: ["Prepare and serve."],
      })
      .expect(201);
  }

  const pageOne = await first.get("/api/recipes?page=1&limit=1").expect(200);
  const pageTwo = await first.get("/api/recipes?page=2&limit=1").expect(200);
  const otherUser = await second.get("/api/recipes?page=1&limit=1").expect(200);

  assert.equal(pageOne.body.total, 3);
  assert.equal(pageOne.body.recipes.length, 1);
  assert.equal(pageTwo.body.recipes.length, 1);
  assert.notEqual(pageOne.body.recipes[0]._id, pageTwo.body.recipes[0]._id);
  assert.equal(otherUser.body.total, 0);

  await first.get("/api/recipes?page=0").expect(400);
  await first.get("/api/recipes?limit=51").expect(400);

  const recipeId = pageOne.body.recipes[0]._id;

  await second.get("/api/recipes/" + recipeId).expect(404);
  await second
    .patch("/api/recipes/" + recipeId)
    .send({ favorite: true })
    .expect(404);
  await second
    .post("/api/generate/" + recipeId)
    .send({ action: "Vegan" })
    .expect(404);
  const edited = {
    title: "Fresh toast",
    ingredients: ["bread"],
    instructions: ["Toast it"],
  };
  await first
    .patch("/api/recipes/" + recipeId)
    .send({ ...edited, ingredients: ["tofu"], diet: "Vegan", calories: 200 })
    .expect(200);
  const changed = await first
    .patch("/api/recipes/" + recipeId)
    .send(edited)
    .expect(200);
  assert.equal(changed.body.recipe.diet, undefined);
  assert.equal(changed.body.recipe.calories, undefined);
  await first.post("/api/recipes").send(edited).expect(409);
  await first
    .patch("/api/recipes/" + recipeId)
    .send({ favorite: true })
    .expect(200);
  assert.equal(
    (await first.get("/api/recipes?q=fre&favorite=true")).body.total,
    1,
  );
  await first
    .patch("/api/auth/me")
    .send({ exclude: ["bread"] })
    .expect(200);
  assert.deepEqual(
    (await first.get("/api/auth/me")).body.user.settings.exclude,
    ["bread"],
  );
  await request(app).delete(`/api/recipes/${recipeId}`).expect(401);
  await first.delete("/api/recipes/not-an-id").expect(400);

  // Another user must not be able to delete it.
  await second.delete(`/api/recipes/${recipeId}`).expect(404);

  // The owner can delete it; a repeat deletion returns 404.
  await first.delete(`/api/recipes/${recipeId}`).expect(204);
  await first.delete(`/api/recipes/${recipeId}`).expect(404);

  const afterDeletion = await first.get("/api/recipes").expect(200);
  assert.equal(afterDeletion.body.total, 2);
});
test("simultaneous saves allow one write and readiness tolerates cache loss", async () => {
  const { redis } = await import("../src/config/redis.js");
  const ping = redis.ping;
  try {
    redis.ping = async () => {
      throw Error();
    };
    assert.equal(
      (await request(app).get("/health/ready").expect(200)).body.status,
      "degraded",
    );
  } finally {
    redis.ping = ping;
  }
  await Recipe.init();
  const { issueSession } = await import("../src/middleware/auth.middleware.js");
  let cookie;
  issueSession({ cookie: (k, v) => (cookie = k + "=" + v) }, userIds[0]);
  const save = () =>
    request(app)
      .post("/api/recipes")
      .set("Cookie", cookie)
      .send({ title: "Soup", ingredients: ["peas"], instructions: ["Boil"] });
  assert.deepEqual(
    (await Promise.all([save(), save()])).map((r) => r.status).sort(),
    [201, 409],
  );
});
