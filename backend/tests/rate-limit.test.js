import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test, after } from "node:test";
import mongoose from "mongoose";
import request from "supertest";

import app from "../src/app.js";
import { connectDatabase } from "../src/config/database.js";
import { User } from "../src/models/user.model.js";

const username = `limit_${randomBytes(5).toString("hex")}`;

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await User.deleteOne({ username });
  }
  await mongoose.disconnect();
});

test("generation requests are limited after 20 attempts", async () => {
  await connectDatabase();
  await User.init();

  const agent = request.agent(app);

  await agent.post("/api/auth/register")
    .send({ username, password: "test-password-123" })
    .expect(201);

  // Invalid inputs consume the limit without calling OpenRouter.
  for (let i = 0; i < 20; i++) {
    await agent.post("/api/generate")
      .send({ ingredients: [] })
      .expect(400);
  }

  const limited = await agent.post("/api/generate")
    .send({ ingredients: [] })
    .expect(429);

  assert.ok(Number(limited.headers["retry-after"]) > 0);
});
