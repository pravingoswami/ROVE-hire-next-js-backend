import { Request, Response } from "express";

import { env } from "../config/env";
import { isGoogleCalendarConfigured } from "../services/google-auth.service";
import { Candidate } from "../models/candidate.model";
import { Interview } from "../models/interview.model";
import { createInterviewMeetEvent } from "../services/google-calendar.service";
import { createTimelineEvent } from "../services/timeline.service";
import { ActorType, InterviewStatus, TimelineEventType } from "../types/enums";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";
import {
  buildPaginationMeta,
  parseSort,
} from "../utils/pagination";
import { listInterviewsQuerySchema } from "../validators/schemas";

export const listInterviews = asyncHandler(async (req: Request, res: Response) => {
  const { status, candidateId, page, limit, sort } =
    listInterviewsQuerySchema.parse(req.query);

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (candidateId) filter.candidateId = candidateId;

  const skip = (page - 1) * limit;

  const [interviews, total] = await Promise.all([
    Interview.find(filter)
      .sort(parseSort(sort))
      .skip(skip)
      .limit(limit)
      .populate("candidateId", "name email status")
      .populate("createdBy", "name email"),
    Interview.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: { interviews },
    meta: buildPaginationMeta(page, limit, total),
  });
});

export const getInterview = asyncHandler(async (req: Request, res: Response) => {
  const interview = await Interview.findById(req.params.id)
    .populate("candidateId", "name email status jobId")
    .populate("createdBy", "name email");

  if (!interview) {
    throw new AppError("Interview not found", 404, "NOT_FOUND");
  }

  res.json({
    success: true,
    data: {
      interview,
      googleMeetIntegration: {
        configured: isGoogleCalendarConfigured(),
        calendarId: isGoogleCalendarConfigured() ? env.googleCalendarId : null,
      },
    },
  });
});

export const completeInterview = asyncHandler(
  async (req: Request, res: Response) => {
    const interview = await Interview.findById(req.params.id);
    if (!interview) {
      throw new AppError("Interview not found", 404, "NOT_FOUND");
    }

    if (interview.status === InterviewStatus.COMPLETED) {
      throw new AppError("Interview is already completed", 409, "CONFLICT");
    }

    interview.status = InterviewStatus.COMPLETED;
    interview.feedback = {
      recommendation: req.body.recommendation,
      note: req.body.note,
      recordedBy: req.user!.id,
      recordedAt: new Date(),
    };
    await interview.save();

    const candidate = await Candidate.findById(interview.candidateId);
    if (candidate) {
      candidate.lastActivityAt = new Date();
      await candidate.save();
    }

    await createTimelineEvent({
      candidateId: interview.candidateId,
      type: TimelineEventType.INTERVIEW_COMPLETED,
      title: "Interview completed",
      description: req.body.note,
      metadata: {
        recommendation: req.body.recommendation,
        interviewId: interview._id,
      },
      actorType: ActorType.HR,
      actorId: req.user!.id,
    });

    res.json({ success: true, data: { interview } });
  }
);
