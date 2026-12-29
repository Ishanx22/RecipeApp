import "./setup.js";
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
process.env.APP_ORIGIN = "http://127.0.0.1:5189";
process.env.MONGO_URI =
  "mongodb://127.0.0.1:27018/rg_browser_" + randomBytes(6).toString("hex");
const { default: app } = await import("../src/app.js");
const { connectDatabase } = await import("../src/config/database.js");
const { redis } = await import("../src/config/redis.js");
await connectDatabase();
globalThis.fetch = async (_, options) => {
  const body = JSON.parse(options.body);
  const input = JSON.parse(body.messages[1].content);
  if (body.max_tokens === 850) {
    const answer = input.question.includes("protein")
      ? {
          answer:
            "Fold in white beans just before the pasta is ready. They add protein and make the sauce creamier.",
          suggestion: "Higher protein",
        }
      : {
          answer:
            "Reserve a little pasta water before draining. Stir it into the tomatoes a spoonful at a time to help the sauce cling.",
        };
    return Response.json({
      choices: [{ message: { content: JSON.stringify(answer) } }],
    });
  }
  const r = {
    title: input.action
      ? "Tomato pasta with white beans"
      : "Tomato & basil penne",
    minutes: 20,
    servings: input.servings || 2,
    difficulty: "Easy",
    cuisine: "Italian",
    diet: "Vegan",
    calories: 420,
    protein: 14,
    ingredients: [
      "200g pasta",
      "2 ripe tomatoes",
      "2 cloves garlic",
      "1 tbsp olive oil",
      "8 basil leaves",
      ...(input.action ? ["100g white beans"] : []),
    ],
    instructions: [
      "Cook the pasta in salted water until just tender. Reserve a cup of cooking water before draining.",
      "Heat the olive oil in a wide pan. Add sliced garlic and cook until fragrant.",
      "Stir in the chopped tomatoes and simmer for eight minutes. Toss with the penne and a splash of pasta water.",
      "Tear over the basil and serve immediately.",
    ],
  };
  return Response.json({
    choices: [{ message: { content: JSON.stringify(r) } }],
  });
};
const server = app.listen(5019, "127.0.0.1");
async function stop() {
  server.close();
  redis.disconnect();
  if (/^rg_browser_[a-f0-9]{12}$/.test(mongoose.connection.name))
    await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
