import mongoose from "mongoose";

const recipeSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    ingredients: {
      type: [String],
      required: true
    },
    instructions: {
      type: [String],
      required: true
    }
  },
  { timestamps: true, versionKey: false }
);

recipeSchema.index({ owner: 1, createdAt: -1 });

export const Recipe = mongoose.model("Recipe", recipeSchema);
