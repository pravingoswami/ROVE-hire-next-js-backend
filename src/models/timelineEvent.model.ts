import { Schema, Types, model } from "mongoose";

import { ActorType, TimelineEventType } from "../types/enums";

export interface ITimelineEvent {
  candidateId: Types.ObjectId;
  type: TimelineEventType;
  title: string;
  description?: string;
  metadata?: Record<string, unknown>;
  actorType: ActorType;
  actorId?: Types.ObjectId;
  createdAt: Date;
}

const timelineEventSchema = new Schema<ITimelineEvent>(
  {
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: "Candidate",
      required: true,
      index: true,
    },
    type: { type: String, enum: Object.values(TimelineEventType), required: true },
    title: { type: String, required: true },
    description: { type: String },
    metadata: { type: Schema.Types.Mixed },
    actorType: { type: String, enum: Object.values(ActorType), required: true },
    actorId: { type: Schema.Types.ObjectId },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

timelineEventSchema.index({ candidateId: 1, createdAt: -1 });

export const TimelineEvent = model<ITimelineEvent>(
  "TimelineEvent",
  timelineEventSchema
);
