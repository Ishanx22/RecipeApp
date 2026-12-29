import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { redis } from "../src/config/redis.js";
import { provide } from "../src/services/provider.js";
import { generator, validateResult } from "../src/services/generation.js";
import {
  rankRecipes,
  normalize,
} from "../src/services/recommendation.service.js";
const meal = {
  title: "Toast",
  ingredients: ["bread"],
  instructions: ["Toast it"],
  diet: "Vegan",
};
after(() => redis.disconnect());
test("expired token, CSRF, malformed JSON and disconnected database", async () => {
  const expired = jwt.sign({ sub: "0".repeat(24) }, process.env.JWT_SECRET, {
    issuer: "recipe-genie",
    audience: "recipe-genie",
    expiresIn: -1,
  });
  await request(app)
    .get("/api/auth/me")
    .set("Cookie", "rg_session=" + expired)
    .expect(401);
  await request(app)
    .post("/api/auth/logout")
    .set("Origin", "https://other.test")
    .expect(403);
  await request(app)
    .post("/api/auth/login")
    .set("Content-Type", "application/json")
    .send("{")
    .expect(400);
  await request(app).get("/health/ready").expect(503);
});
test("concurrent canonical requests coalesce per owner and clear after failures", async () => {
  let calls = 0;
  const g = generator(
    async () => {
      if (++calls === 1) throw Error();
      return meal;
    },
    { get: async () => null, set: async () => {} },
  );
  const run = (i) =>
    g.generate("a", {
      ingredients: i % 2 ? ["bread", "Bread", "salt"] : [" Salt ", "bread"],
    });
  await assert.rejects(run(0));
  await Promise.all(Array.from({ length: 20 }, (_, i) => run(i)));
  assert.equal(calls, 2);
  assert.equal(g.stats.joined, 19);
});
test("provider backs off, respects long quota delays and times out", async () => {
  const waits = [];
  let n = 0;
  await assert.rejects(
    provide(
      {},
      {
        send: async () => {
          n++;
          return new Response(null, { status: 503 });
        },
        wait: async (ms) => waits.push(ms),
      },
    ),
    { status: 502 },
  );
  assert.equal(n, 3);
  assert.ok(waits[0] >= 200 && waits[1] >= 400);
  await assert.rejects(
    provide(
      {},
      {
        send: async () =>
          new Response(null, { status: 429, headers: { "retry-after": "60" } }),
      },
    ),
    { status: 429, retryAfter: 60 },
  );
  await assert.rejects(
    provide(
      {},
      {
        timeout: 5,
        send: (_, opts) =>
          new Promise((_, reject) => {
            const timer = setTimeout(reject, 500);
            opts.signal.addEventListener("abort", () => {
              clearTimeout(timer);
              reject(opts.signal.reason);
            });
          }),
      },
    ),
    { status: 504 },
  );
});
test("invalid output cannot enter cache", async () => {
  let writes = 0;
  const g = generator(async () => ({}), {
    get: async () => "{}",
    set: () => writes++,
  });
  await assert.rejects(g.generate("a", {}));
  assert.equal(writes, 0);
  assert.throws(() => validateResult(meal, { exclude: ["bread"] }));
  assert.throws(() =>
    validateResult({ ...meal, diet: "Any" }, { diet: "Vegan" }),
  );
});
test("ranking uses dietary labels, time, favourites and stable ties", () => {
  assert.equal(normalize("1 1/2 cups diced tomatoes"), "tomato");
  const rows = [
    meal,
    { ...meal, title: "Beta" },
    { ...meal, title: "Fast", minutes: 10, favorite: true },
    { ...meal, title: "Avoid", diet: "Any" },
  ];
  const ranked = rankRecipes(["bread"], rows, 5, {
    diet: "Vegan",
    minutes: 15,
  });
  assert.deepEqual(
    ranked.map((r) => r.recipe.title),
    ["Fast", "Beta", "Toast"],
  );
  assert.deepEqual(rankRecipes([], rows), []);
});
test("diet checks catch some misleading labels and modifications preserve time bounds", () => {
  assert.throws(() =>
    validateResult({ ...meal, ingredients: ["1 cup milk"] }, { diet: "Vegan" }),
  );
  assert.throws(() =>
    validateResult(
      { ...meal, minutes: 40 },
      { action: "Quicker", original: { minutes: 30 } },
    ),
  );
  assert.deepEqual(validateResult(meal, { action: "Vegan" }), meal);
});
test("non-transient errors are not retried", async () => {
  let calls = 0;
  await assert.rejects(
    provide(
      {},
      {
        send: async () => {
          calls++;
          return new Response(null, { status: 400 });
        },
      },
    ),
    { status: 502 },
  );
  assert.equal(calls, 1);
});

test("personalized generation needs ingredient overlap", () => {
  assert.throws(() =>
    validateResult(
      { ...meal, servings: 2 },
      { ingredients: ["rice"], servings: 2 },
    ),
  );
  assert.equal(
    validateResult(
      { ...meal, servings: 2 },
      { ingredients: ["bread"], servings: 2 },
    ).title,
    "Toast",
  );
});

import { preferences } from "../src/schemas/recipe.js";
test("profile compatibility hides discontinued fields and incompatible proteins", () => {
  assert.deepEqual(
    preferences({
      diet: "Vegan",
      proteins: ["Chicken", "Lentils", "Paneer"],
      plan: [{}],
      pantry: ["rice"],
    }),
    { diet: "Vegan", proteins: ["Lentils"] },
  );
  assert.deepEqual(
    preferences({ diet: "Pescatarian", proteins: ["Fish", "Mutton"] }).proteins,
    ["Fish"],
  );
});

test("nutrition targets require consistent estimates and ingredient matching respects whole words", () => {
  const input = { protein: 30, calories: 500 };
  for (const [values, code] of [
    [{ calories: 450 }, "protein"],
    [{ protein: 30 }, "calories"],
    [{ protein: 30, calories: 530 }, "calories"],
    [{ protein: 40, calories: 120 }, "invalid_output"],
  ]) {
    assert.throws(() => validateResult({ ...meal, ...values }, input), {
      code,
    });
  }
  assert.throws(
    () =>
      validateResult(
        { ...meal, ingredients: ["eggplant"] },
        { ingredients: ["egg"] },
      ),
    { code: "ingredients" },
  );
  assert.equal(
    validateResult(
      { ...meal, ingredients: ["200 g cooked rice"] },
      { ingredients: ["rice"] },
    ).title,
    "Toast",
  );
});

test("metadata in generated titles is rejected before storage", () => {
  assert.throws(
    () => validateResult({ ...meal, title: "Pasta (Vegetarian, 20, 450," }, {}),
    { code: "invalid_output" },
  );
  assert.throws(
    () =>
      validateResult(
        { ...meal, title: "Toast (Easy) (2) (350) (Easy) (2) (350)" },
        {},
      ),
    { code: "invalid_output" },
  );
});
