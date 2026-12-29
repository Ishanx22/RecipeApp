import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    settings: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 32,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const User = mongoose.model("User", userSchema);
