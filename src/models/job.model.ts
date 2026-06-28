import { Schema, Types, model } from "mongoose";

import { JobStatus } from "../types/enums";

export interface IJob {
  title: string;
  description: string;
  requiredSkills: string[];
  status: JobStatus;
  createdBy: Types.ObjectId;
  candidateCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchema = new Schema<IJob>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    requiredSkills: { type: [String], default: [] },
    status: {
      type: String,
      enum: Object.values(JobStatus),
      default: JobStatus.OPEN,
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    candidateCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ title: "text", requiredSkills: "text" });

export const Job = model<IJob>("Job", jobSchema);
