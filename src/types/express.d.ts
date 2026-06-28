import { Types } from "mongoose";

export interface AuthUser {
  id: Types.ObjectId;
  email: string;
  name: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
