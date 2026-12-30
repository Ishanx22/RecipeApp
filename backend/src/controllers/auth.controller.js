import { preferences } from "../schemas/recipe.js";
import bcrypt from "bcrypt";
import { User } from "../models/user.model.js";
import { registerSchema, loginSchema } from "../schemas/auth.schema.js";
import { issueSession, cookieOptions } from "../middleware/auth.middleware.js";

const dummyHash = await bcrypt.hash("dummy-authentication-password", 12);

function publicUser(user) {
  return {
    id: String(user._id),
    settings: preferences(user.settings),
    username: user.username,
  };
}

export async function register(req, res) {
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid registration data" });
  }

  try {
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await User.create({
      username: parsed.data.username,
      passwordHash,
    });

    issueSession(res, user._id);
    return res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "Username unavailable" });
    }
    throw error;
  }
}

export async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid login data" });
  }

  const user = await User.findOne({
    username: parsed.data.username,
  }).select("+passwordHash");

  const valid = await bcrypt.compare(
    parsed.data.password,
    user?.passwordHash ?? dummyHash,
  );

  if (!user || !valid) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  issueSession(res, user._id);
  return res.json({ user: publicUser(user) });
}

export async function me(req, res) {
  const user = await User.findById(req.userId).select("username settings");

  if (!user) {
    return res.status(401).json({ error: "Account unavailable" });
  }

  return res.json({ user: publicUser(user) });
}

export function logout(req, res) {
  res.clearCookie("rg_session", cookieOptions);
  return res.json({ message: "Logged out" });
}
