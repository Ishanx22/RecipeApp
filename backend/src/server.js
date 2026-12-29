import mongoose from "mongoose";
import app from "./app.js";
import { env } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import { User } from "./models/user.model.js";

try {
  await connectDatabase();

  // Wait for the unique username index before accepting registrations.
  await User.init();

  app.listen(env.PORT, () => {
    console.log(`Recipe Genie API running on port ${env.PORT}`);
  });
} catch (error) {
  console.error("Startup failed:", error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
}
