import { Request, Response } from "express";

import { env } from "../config/env";
import {
  comparePassword,
  hashPassword,
  signToken,
} from "../middleware/auth.middleware";
import { User } from "../models/user.model";
import { UserRole } from "../types/enums";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await comparePassword(password, user.passwordHash))) {
    throw new AppError("Invalid email or password", 401, "UNAUTHORIZED");
  }

  const token = signToken(user);

  res.cookie("rove_session", token, {
    httpOnly: true,
    sameSite: env.isProduction ? "none" : "lax",
    secure: env.isProduction,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    },
  });
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie("rove_session", {
    httpOnly: true,
    sameSite: env.isProduction ? "none" : "lax",
    secure: env.isProduction,
  });
  res.json({ success: true, data: { message: "Logged out successfully" } });
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  res.json({
    success: true,
    data: { user: req.user },
  });
});

export async function ensureDefaultHrUser(): Promise<void> {
  const email = "hr@rovehire.demo";
  const existing = await User.findOne({ email });
  if (existing) {
    return;
  }

  await User.create({
    email,
    name: "HR Admin",
    passwordHash: await hashPassword("RoveHire2026!"),
    role: UserRole.HR_ADMIN,
  });

  console.log("Default HR user created: hr@rovehire.demo / RoveHire2026!");
}
