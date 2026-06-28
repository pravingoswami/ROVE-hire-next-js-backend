import { Request, Response } from "express";

import { Candidate } from "../models/candidate.model";
import { Job } from "../models/job.model";
import { createTimelineEvent } from "../services/timeline.service";
import { findValidMagicToken } from "../services/token.service";
import { formatCandidateStatus } from "../services/status.service";
import { sendApplicationSubmittedEmails } from "../services/email.service";
import {
  ActorType,
  CandidateStatus,
  TimelineEventType,
} from "../types/enums";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";

export const getApplicationForm = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await findValidMagicToken(String(req.params.token));

    if (result.error === "NOT_FOUND") {
      throw new AppError("Invalid application link", 404, "NOT_FOUND");
    }

    if (result.error === "TOKEN_USED") {
      throw new AppError("This application link has already been used", 409, "TOKEN_USED");
    }

    if (result.error === "TOKEN_EXPIRED") {
      throw new AppError("This application link has expired", 410, "TOKEN_EXPIRED");
    }

    const candidate = await Candidate.findById(result.magicToken!.candidateId);
    if (!candidate) {
      throw new AppError("Candidate not found", 404, "NOT_FOUND");
    }

    const job = await Job.findById(candidate.jobId).select("title description status");

    res.json({
      success: true,
      data: {
        candidate: {
          name: candidate.name,
          email: candidate.email,
          status: candidate.status,
          statusLabel: formatCandidateStatus(candidate.status),
        },
        job,
      },
    });
  }
);

export const submitApplicationForm = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await findValidMagicToken(String(req.params.token));

    if (result.error === "NOT_FOUND") {
      throw new AppError("Invalid application link", 404, "NOT_FOUND");
    }

    if (result.error === "TOKEN_USED") {
      throw new AppError("This application link has already been used", 409, "TOKEN_USED");
    }

    if (result.error === "TOKEN_EXPIRED") {
      throw new AppError("This application link has expired", 410, "TOKEN_EXPIRED");
    }

    const magicToken = result.magicToken!;
    const candidate = await Candidate.findById(magicToken.candidateId);

    if (!candidate) {
      throw new AppError("Candidate not found", 404, "NOT_FOUND");
    }

    if (candidate.status !== CandidateStatus.APPLIED) {
      throw new AppError("Application form has already been submitted", 409, "CONFLICT");
    }

    candidate.phone = req.body.phone;
    candidate.location = req.body.location;
    candidate.currentRole = req.body.currentRole;
    candidate.noticePeriod = req.body.noticePeriod;
    candidate.salaryExpectation = req.body.salaryExpectation;
    candidate.linkedInUrl = req.body.linkedInUrl;
    candidate.status = CandidateStatus.FORM_SUBMITTED;
    candidate.lastActivityAt = new Date();
    await candidate.save();

    magicToken.usedAt = new Date();
    await magicToken.save();

    await createTimelineEvent({
      candidateId: candidate._id,
      type: TimelineEventType.APPLICATION_SUBMITTED,
      title: "Application submitted",
      description: `${candidate.name} completed the application form`,
      actorType: ActorType.CANDIDATE,
    });

    const job = await Job.findById(candidate.jobId).select("title");

    void sendApplicationSubmittedEmails(
      candidate.name,
      candidate.email,
      job?.title ?? "your role"
    ).catch((err) => console.error("Failed to send application emails:", err));

    res.json({
      success: true,
      data: {
        message: "Application submitted successfully",
        candidate: {
          id: candidate._id,
          status: candidate.status,
          statusLabel: formatCandidateStatus(candidate.status),
        },
      },
    });
  }
);
