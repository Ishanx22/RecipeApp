import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test, after } from "node:test";
import mongoose from "mongoose";
import request from "supertest";

import app from "../src/app.js";
import { connectDatabase } from "../src/config/database.js";
import { User } from "../src/models/user.model.js";

const username = `test_${randomBytes(6).toString("hex")}`;
const password = "test-password-123";

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await User.deleteOne({ username });
  }
  await mongoose.disconnect();
});

test("registration, login and protected access", async () => {
  await connectDatabase();
  await User.init();

  const agent = request.agent(app);

  await request(app).get("/api/auth/me").expect(401);

  const registration = await agent
    .post("/api/auth/register")
    .send({ username, password })
    .expect(201);

  assert.equal(registration.body.user.username, username);
  assert.equal(registration.body.user.passwordHash, undefined);

  const stored = await User.findOne({ username })
    .select("+passwordHash");

  assert.ok(stored);
  assert.notEqual(stored.passwordHash, password);

  await agent.get("/api/auth/me").expect(200);

  await request(app)
    .post("/api/auth/register")
    .send({ username, password })
    .expect(409);

  await agent.post("/api/auth/logout").expect(200);
  await agent.get("/api/auth/me").expect(401);

  await agent.post("/api/auth/login")
    .send({ username, password: "wrong-password" })
    .expect(401);

  await agent.post("/api/auth/login")
    .send({ username, password })
    .expect(200);

  await agent.get("/api/auth/me").expect(200);
});
