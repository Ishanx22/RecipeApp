import mongoose from "mongoose";
import { connectDatabase } from "../src/config/database.js";
import { Recipe } from "../src/models/recipe.model.js";
import { fields } from "../src/services/recipe.js";
let updated = 0,
  duplicates = 0,
  invalid = 0;
try {
  await connectDatabase();
  await Recipe.init();
  for await (const r of Recipe.find({ search: { $exists: false } })
    .select("title ingredients instructions")
    .lean()
    .cursor()) {
    try {
      const { search, fingerprint } = fields({
        title: r.title,
        ingredients: r.ingredients,
        instructions: r.instructions,
      });
      const filter = { _id: r._id, search: { $exists: false } };
      try {
        await Recipe.updateOne(
          filter,
          { $set: { search, fingerprint } },
          { timestamps: false },
        );
        updated++;
      } catch (err) {
        if (err.code !== 11000) throw err;
        await Recipe.updateOne(
          filter,
          { $set: { search } },
          { timestamps: false },
        );
        duplicates++;
      }
    } catch (err) {
      if (err.name !== "ZodError") throw err;
      invalid++;
    }
  }
  console.log({ updated, duplicates, invalid });
} finally {
  await mongoose.disconnect();
}
