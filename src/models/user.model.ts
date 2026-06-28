import { Schema, model } from "mongoose";

import { UserRole } from "../types/enums";

export interface IUser {
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: Object.values(UserRole), default: UserRole.HR_ADMIN },
  },
  { timestamps: true }
);

export const User = model<IUser>("User", userSchema);
