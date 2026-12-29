import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import { register, login, me, logout } from "../controllers/auth.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many authentication requests",
  },
});

router.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.get(
  "/me",
  (req, res, next) =>
    req.query.optional === "1" && !req.cookies?.rg_session
      ? res.json({ user: null })
      : next(),
  authenticate,
  me,
);
router.post("/logout", logout);

import { settings, preferences } from "../schemas/recipe.js";
import { User } from "../models/user.model.js";
router.patch("/me", authenticate, async (req, res) => {
  const data = settings.parse(req.body);
  const update = Object.fromEntries(
    Object.entries(data).map(([key, value]) => ["settings." + key, value]),
  );
  const user = await User.findByIdAndUpdate(
    req.userId,
    { $set: update },
    { returnDocument: "after" },
  );
  if (!user) return res.status(401).json({ error: "Account unavailable" });
  res.json({
    user: {
      id: user.id,
      username: user.username,
      settings: preferences(user.settings),
    },
  });
});
export default router;
