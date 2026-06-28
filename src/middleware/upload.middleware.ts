import multer, { FileFilterCallback } from "multer";
import { NextFunction, Request, Response } from "express";

import { AppError } from "../utils/AppError";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const storage = multer.memoryStorage();

function pdfFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
) {
  if (file.mimetype !== "application/pdf") {
    cb(new AppError("Only PDF files are allowed", 400, "VALIDATION_ERROR"));
    return;
  }
  cb(null, true);
}

export const uploadResume = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: pdfFilter,
});

export function validatePdfMagicBytes(buffer: Buffer): void {
  const header = buffer.subarray(0, 4).toString("utf8");
  if (!header.startsWith("%PDF")) {
    throw new AppError("Invalid PDF file", 400, "VALIDATION_ERROR");
  }
}

export function handleMulterError(
  err: unknown,
  _req: Request,
  _res: Response,
  next: NextFunction
) {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      next(new AppError("File exceeds 10 MB limit", 413, "FILE_TOO_LARGE"));
      return;
    }
    next(new AppError(err.message, 400, "VALIDATION_ERROR"));
    return;
  }
  next(err);
}
