import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const TOKEN_ISSUER = "recipe-genie";
const TOKEN_AUDIENCE = "recipe-genie";

export const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/"
};

export function issueSession(res, userId) {
  const token = jwt.sign(
    { sub: String(userId) },
    env.JWT_SECRET,
    {
      algorithm: "HS256",
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      expiresIn: "1h"
    }
  );

  res.cookie("rg_session", token, {
    ...cookieOptions,
    maxAge: 3600000
  });
}

export function authenticate(req, res, next) {
  try {
    const token = req.cookies?.rg_session;

    if (!token) {
      return res.status(401).json({
        error: "Authentication required"
      });
    }

    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE
    });

    if (
      typeof payload !== "object" ||
      !/^[a-f0-9]{24}$/i.test(payload.sub ?? "")
    ) {
      throw new Error("Invalid token subject");
    }

    req.userId = payload.sub;
    next();
  } catch {
    return res.status(401).json({
      error: "Invalid or expired session"
    });
  }
}
