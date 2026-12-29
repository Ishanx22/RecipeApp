import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectDatabase() {
  await mongoose.connect(env.MONGO_URI, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
  });

  console.log("MongoDB connected");
}

export async function checkDatabase() {
  try {
    if (mongoose.connection.readyState !== 1) {
      return false;
    }

    await mongoose.connection.db.admin().ping();
    return true;
  } catch {
    return false;
  }
}
