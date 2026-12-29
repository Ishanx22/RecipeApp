import "../tests/setup.js";
import mongoose from "mongoose";
import request from "supertest";
import { setTimeout as delay } from "node:timers/promises";
import { rankRecipes } from "../src/services/recommendation.service.js";
import { generator } from "../src/services/generation.js";
import { Recipe } from "../src/models/recipe.model.js";
import { redis } from "../src/config/redis.js";
import { connectDatabase } from "../src/config/database.js";
import app from "../src/app.js";
const meal = {
  title: "Toast",
  ingredients: ["2 eggs", "1 tomato", "bread", "salt", "milk", "cheese"],
  instructions: ["Cook"],
};
const owner = new mongoose.Types.ObjectId();
const keys = new Set();
let calls = 0;
const g = generator(
  async () => {
    calls++;
    await delay(40);
    return meal;
  },
  {
    get: (k) => redis.get(k),
    set: (k, ...args) => {
      keys.add(k);
      return redis.set(k, ...args);
    },
  },
);
async function measure(label, n, c, fn) {
  const times = [];
  let errors = 0;
  calls = 0;
  for (let i = 0; i < n; i += c)
    await Promise.all(
      Array.from({ length: c }, async (_, j) => {
        const start = performance.now();
        try {
          await fn(i + j);
        } catch {
          errors++;
        }
        times.push(performance.now() - start);
      }),
    );
  times.sort((a, b) => a - b);
  console.log({
    label,
    n,
    c,
    median: times[Math.ceil(n * 0.5) - 1].toFixed(3),
    p95: times[Math.ceil(n * 0.95) - 1].toFixed(3),
    errors,
    calls,
  });
  if (errors) throw Error("benchmark failed");
}
try {
  await connectDatabase();
  await Recipe.init();
  for (const n of [100, 1000, 10000]) {
    const rows = Array.from({ length: n }, (_, i) => ({
      ...meal,
      title: "Toast " + i,
      _id: i,
    }));
    const rank = () => rankRecipes(["egg", "bread", "tomatoes"], rows);
    rank();
    await measure("ranking " + n, 30, 1, rank);
  }
  const generate = (i) =>
    g.generate(owner, { ingredients: ["bread", "spice " + i] });
  await measure("miss", 30, 1, generate);
  await measure("hit", 30, 1, generate);
  await measure("same key", 20, 20, () => generate(50));
  await Recipe.insertMany(
    Array.from({ length: 1000 }, (_, i) => ({
      ...meal,
      owner,
      search: "toast " + i,
    })),
  );
  for (const [filter, order] of [
    [{ owner }, { createdAt: -1, _id: -1 }],
    [
      { owner, search: /^toast 99/ },
      { search: 1, _id: 1 },
    ],
  ]) {
    const plan = await Recipe.find(filter)
      .sort(order)
      .limit(20)
      .explain("executionStats");
    const { nReturned, totalKeysExamined, totalDocsExamined } =
      plan.executionStats;
    console.log({
      nReturned,
      totalKeysExamined,
      totalDocsExamined,
      indexes: JSON.stringify(plan.queryPlanner.winningPlan).match(
        /"indexName":"[^"]+"/g,
      ),
    });
  }
  await measure("HTTP health", 100, 5, () =>
    request(app).get("/health").expect(200),
  );
} finally {
  if (keys.size) await redis.del(...keys);
  redis.disconnect();
  if (mongoose.connection.readyState === 1) await Recipe.deleteMany({ owner });
  await mongoose.disconnect();
}
