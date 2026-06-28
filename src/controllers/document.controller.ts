import { Request, Response } from "express";

import { Document } from "../models/document.model";
import { getDownloadUrl, readFile } from "../services/storage.service";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";
import { isR2Configured } from "../config/env";

export const downloadDocument = asyncHandler(
  async (req: Request, res: Response) => {
    const document = await Document.findById(req.params.id);
    if (!document) {
      throw new AppError("Document not found", 404, "NOT_FOUND");
    }

    if (isR2Configured()) {
      const url = await getDownloadUrl(document.storageKey);
      res.json({ success: true, data: { downloadUrl: url, document } });
      return;
    }

    const buffer = await readFile(document.storageKey);
    res.setHeader("Content-Type", document.mimeType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${document.fileName}"`
    );
    res.send(buffer);
  }
);
