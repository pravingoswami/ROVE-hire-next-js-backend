import { Schema, Types, model } from "mongoose";

import {
  InterviewRecommendation,
  InterviewStatus,
  InterviewType,
} from "../types/enums";

export interface IInterviewFeedback {
  recommendation: InterviewRecommendation;
  note: string;
  recordedBy: Types.ObjectId;
  recordedAt: Date;
}

export interface IInterview {
  candidateId: Types.ObjectId;
  scheduledAt: Date;
  type: InterviewType;
  interviewerName: string;
  notes?: string;
  meetLink?: string;
  googleCalendarEventId?: string;
  status: InterviewStatus;
  feedback?: IInterviewFeedback;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const interviewSchema = new Schema<IInterview>(
  {
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: "Candidate",
      required: true,
      index: true,
    },
    scheduledAt: { type: Date, required: true, index: true },
    type: { type: String, enum: Object.values(InterviewType), required: true },
    interviewerName: { type: String, required: true, trim: true },
    notes: { type: String },
    meetLink: { type: String, trim: true },
    googleCalendarEventId: { type: String, trim: true },
    status: {
      type: String,
      enum: Object.values(InterviewStatus),
      default: InterviewStatus.SCHEDULED,
    },
    feedback: {
      recommendation: { type: String, enum: Object.values(InterviewRecommendation) },
      note: { type: String },
      recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
      recordedAt: { type: Date },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export const Interview = model<IInterview>("Interview", interviewSchema);
