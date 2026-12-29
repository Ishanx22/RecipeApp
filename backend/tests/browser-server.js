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
  if (body.max_tokens === 850) {
    const { question } = JSON.parse(body.messages[1].content);
    const answer = question.includes("shopping")
      ? "You have tomato and pasta. Add fresh basil to finish the dish."
      : "Cook the pasta until tender.";
    return Response.json({
      choices: [
        { message: { content: JSON.stringify({ answer, items: ["basil"] }) } },
      ],
    });
  }
  return Response.json({
    choices: [
      {
        message: {
          content: JSON.stringify({
            title: "Tomato pasta",
            ingredients: ["2 tomatoes", "200g pasta"],
            instructions: [
              "Boil pasta until tender.",
              "Toss with cooked tomatoes.",
            ],
            servings: 2,
            minutes: 20,
          }),
        },
      },
    ],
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
