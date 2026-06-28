import { Types } from "mongoose";

import { TimelineEvent } from "../models/timelineEvent.model";
import { ActorType, TimelineEventType } from "../types/enums";

interface CreateTimelineEventInput {
  candidateId: Types.ObjectId | string;
  type: TimelineEventType;
  title: string;
  description?: string;
  metadata?: Record<string, unknown>;
  actorType: ActorType;
  actorId?: Types.ObjectId | string;
}

export async function createTimelineEvent(input: CreateTimelineEventInput) {
  return TimelineEvent.create({
    candidateId: input.candidateId,
    type: input.type,
    title: input.title,
    description: input.description,
    metadata: input.metadata,
    actorType: input.actorType,
    actorId: input.actorId,
  });
}

export async function getTimelineForCandidate(candidateId: string) {
  return TimelineEvent.find({ candidateId }).sort({ createdAt: -1 });
}
