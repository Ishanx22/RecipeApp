import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authenticate } from "../middleware/auth.middleware.js";
import { recipe } from "../schemas/recipe.js";
import { findPhoto } from "../services/photos.js";
import { env } from "../config/env.js";
const router = Router();
const input = recipe.pick({ title: true, ingredients: true });
router.post(
  "/",
  authenticate,
  rateLimit({
    windowMs: 60000,
    limit: 36,
    message: { error: "Try again shortly" },
  }),
  async (req, res) => {
    const data = input.parse(req.body);
    res.json({ photo: env.NODE_ENV === "test" ? null : await findPhoto(data) });
  },
);
export default router;
