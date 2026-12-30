import mongoose from "mongoose";

const recipeSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    share: { type: String, unique: true, sparse: true, select: false },
    search: String,
    fingerprint: String,
    favorite: { type: Boolean, default: false },
    servings: Number,
    minutes: Number,
    diet: String,
    cuisine: String,
    difficulty: String,
    calories: Number,
    protein: Number,
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    ingredients: {
      type: [String],
      required: true,
    },
    instructions: {
      type: [String],
      required: true,
    },
  },
  { timestamps: true, versionKey: false },
);

recipeSchema.index({ owner: 1, createdAt: -1, _id: -1 });
recipeSchema.index({ owner: 1, search: 1, _id: 1 });
recipeSchema.index({ owner: 1, favorite: 1, createdAt: -1, _id: -1 });
recipeSchema.index(
  { owner: 1, fingerprint: 1 },
  {
    unique: true,
    partialFilterExpression: { fingerprint: { $type: "string" } },
  },
);

export const Recipe = mongoose.model("Recipe", recipeSchema);
