import { NextFunction, Request, Response } from "express";
import { ZodSchema } from "zod";

import { AppError } from "../utils/AppError";

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      next(
        new AppError("Validation failed", 400, "VALIDATION_ERROR", result.error.flatten())
      );
      return;
    }

    req.body = result.data;
    next();
  };
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      next(
        new AppError("Validation failed", 400, "VALIDATION_ERROR", result.error.flatten())
      );
      return;
    }

    req.query = result.data as typeof req.query;
    next();
  };
}
