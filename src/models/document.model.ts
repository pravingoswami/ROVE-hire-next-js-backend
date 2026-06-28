import { Schema, Types, model } from "mongoose";

import { DocumentType } from "../types/enums";

export interface IOfferMetadata {
  roleTitle: string;
  salary: { currency: string; amount: number };
  startDate: string;
  reportingManager: string;
  workLocation: string;
}

export interface IDocument {
  candidateId: Types.ObjectId;
  type: DocumentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  metadata?: IOfferMetadata;
  generatedAt: Date;
  uploadedBy?: Types.ObjectId;
}

const documentSchema = new Schema<IDocument>(
  {
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: "Candidate",
      required: true,
      index: true,
    },
    type: { type: String, enum: Object.values(DocumentType), required: true },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true, default: "application/pdf" },
    sizeBytes: { type: Number, required: true },
    storageKey: { type: String, required: true },
    metadata: {
      roleTitle: String,
      salary: { currency: String, amount: Number },
      startDate: String,
      reportingManager: String,
      workLocation: String,
    },
    generatedAt: { type: Date, default: Date.now },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: false }
);

export const Document = model<IDocument>("Document", documentSchema);
