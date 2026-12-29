import mongoose from "mongoose";
import app from "./app.js";
import { env } from "./config/env.js";
import { redis } from "./config/redis.js";
import { connectDatabase } from "./config/database.js";
import { User } from "./models/user.model.js";
import { Recipe } from "./models/recipe.model.js";
let server,
  closing = false;
async function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  setTimeout(() => process.exit(1), 20000).unref();
  if (server) await new Promise((resolve) => server.close(resolve));
  redis.disconnect();
  await mongoose.disconnect();
  process.exitCode = code;
}
try {
  await connectDatabase();
  await Promise.all([User.init(), Recipe.init()]);
  server = app.listen(env.PORT, () =>
    console.log(JSON.stringify({ event: "ready", port: env.PORT })),
  );
  server.on("error", () => shutdown(1));
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => shutdown());
} catch {
  console.error("Startup failed. Check database connectivity and indexes.");
  await shutdown(1);
}
