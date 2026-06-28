import { Schema, Types, model } from "mongoose";

import { CandidateStatus } from "../types/enums";

export interface ISalaryExpectation {
  currency: string;
  amount: number;
}

export interface ICandidate {
  name: string;
  email: string;
  phone?: string;
  location?: string;
  currentRole?: string;
  noticePeriod?: string;
  salaryExpectation?: ISalaryExpectation;
  linkedInUrl?: string;
  jobId: Types.ObjectId;
  status: CandidateStatus;
  lastActivityAt: Date;
  rejectionReason?: string;
  hiredAt?: Date;
  rejectedAt?: Date;
  resumeDocumentId?: Types.ObjectId;
  offerDocumentIds: Types.ObjectId[];
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const candidateSchema = new Schema<ICandidate>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String },
    location: { type: String },
    currentRole: { type: String },
    noticePeriod: { type: String },
    salaryExpectation: {
      currency: { type: String },
      amount: { type: Number },
    },
    linkedInUrl: { type: String },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", required: true, index: true },
    status: {
      type: String,
      enum: Object.values(CandidateStatus),
      default: CandidateStatus.APPLIED,
      index: true,
    },
    lastActivityAt: { type: Date, default: Date.now, index: true },
    rejectionReason: { type: String },
    hiredAt: { type: Date },
    rejectedAt: { type: Date },
    resumeDocumentId: { type: Schema.Types.ObjectId, ref: "Document" },
    offerDocumentIds: [{ type: Schema.Types.ObjectId, ref: "Document" }],
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

candidateSchema.index({ email: 1, jobId: 1 }, { unique: true });
candidateSchema.index({ status: 1, lastActivityAt: -1 });
candidateSchema.index({ jobId: 1, status: 1 });
candidateSchema.index({ name: "text", email: "text" });

export const Candidate = model<ICandidate>("Candidate", candidateSchema);
