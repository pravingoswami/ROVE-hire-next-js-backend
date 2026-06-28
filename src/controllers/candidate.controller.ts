import { Request, Response } from "express";

import { env } from "../config/env";
import {
  canAutoGenerateMeetLinks,
  formatGoogleMeetError,
  getGoogleMeetDiagnostics,
  isGoogleCalendarConfigured,
} from "../services/google-auth.service";
import { Candidate } from "../models/candidate.model";
import { Document } from "../models/document.model";
import { Interview } from "../models/interview.model";
import { Job } from "../models/job.model";
import { MagicToken } from "../models/magicToken.model";
import { assertUniqueCandidateForJob } from "../services/candidate.service";
import {
  sendMagicLinkEmail,
  sendOfferSentEmail,
  sendInterviewScheduledEmail,
  sendStatusUpdateEmail,
} from "../services/email.service";
import { buildStorageKey, uploadFile } from "../services/storage.service";
import { createInterviewMeetEvent, buildInterviewAttendeeEmails } from "../services/google-calendar.service";
import { createTimelineEvent, getTimelineForCandidate } from "../services/timeline.service";
import {
  createMagicToken,
} from "../services/token.service";
import { generateNdaPdf, generateOfferLetterPdf } from "../services/pdf.service";
import {
  assertStatusTransition,
  canGenerateOffer,
  formatCandidateStatus,
} from "../services/status.service";
import {
  ActorType,
  CandidateStatus,
  DocumentType,
  InterviewStatus,
  JobStatus,
  TimelineEventType,
} from "../types/enums";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";
import { validatePdfMagicBytes } from "../middleware/upload.middleware";
import { listCandidatesQuerySchema } from "../validators/schemas";
import { buildPaginationMeta } from "../utils/pagination";

export const listCandidates = asyncHandler(async (req: Request, res: Response) => {
  const { status, search, jobId, page, limit, sort } =
    listCandidatesQuerySchema.parse(req.query);

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (jobId) filter.jobId = jobId;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ name: regex }, { currentRole: regex }];
  }

  const skip = (page - 1) * limit;
  const sortField = sort.startsWith("-") ? sort.slice(1) : sort;
  const sortOrder = sort.startsWith("-") ? -1 : 1;

  const [candidates, total] = await Promise.all([
    Candidate.find(filter)
      .sort({ [sortField]: sortOrder })
      .skip(skip)
      .limit(limit)
      .populate("jobId", "title status"),
    Candidate.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: { candidates },
    meta: buildPaginationMeta(page, limit, total),
  });
});

export const createCandidate = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, jobId } = req.body;
  const file = req.file;

  if (!file) {
    throw new AppError("Resume PDF is required", 400, "VALIDATION_ERROR");
  }

  validatePdfMagicBytes(file.buffer);

  const job = await Job.findById(jobId);
  if (!job) {
    throw new AppError("Job not found", 404, "NOT_FOUND");
  }

  if (job.status !== JobStatus.OPEN) {
    throw new AppError("Cannot add candidates to a closed job", 403, "FORBIDDEN");
  }

  await assertUniqueCandidateForJob(email, jobId);

  const candidate = await Candidate.create({
    name,
    email,
    jobId,
    status: CandidateStatus.APPLIED,
    lastActivityAt: new Date(),
    createdBy: req.user!.id,
    offerDocumentIds: [],
  });

  const storageKey = buildStorageKey(
    candidate._id.toString(),
    "resume",
    file.originalname
  );

  const savedKey = await uploadFile(storageKey, file.buffer, file.mimetype);

  const document = await Document.create({
    candidateId: candidate._id,
    type: DocumentType.RESUME,
    fileName: file.originalname,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    storageKey: savedKey,
    uploadedBy: req.user!.id,
  });

  candidate.resumeDocumentId = document._id;
  await candidate.save();

  const { magicLink, expiresAt } = await createMagicToken(candidate._id.toString());

  void sendMagicLinkEmail(name, email, job.title, magicLink).catch((err) =>
    console.error("Failed to send magic link email:", err)
  );

  await createTimelineEvent({
    candidateId: candidate._id,
    type: TimelineEventType.CANDIDATE_CREATED,
    title: "Candidate added",
    description: `${name} was added to ${job.title}`,
    actorType: ActorType.HR,
    actorId: req.user!.id,
  });

  await Job.findByIdAndUpdate(jobId, { $inc: { candidateCount: 1 } });

  res.status(201).json({
    success: true,
    data: {
      candidate,
      document,
      magicLink,
      magicLinkExpiresAt: expiresAt,
    },
  });
});

export const getCandidate = asyncHandler(async (req: Request, res: Response) => {
  const candidate = await Candidate.findById(req.params.id)
    .populate("jobId", "title status description requiredSkills")
    .populate("resumeDocumentId")
    .populate("offerDocumentIds");

  if (!candidate) {
    throw new AppError("Candidate not found", 404, "NOT_FOUND");
  }

  const [timeline, interviews, documents] = await Promise.all([
    getTimelineForCandidate(String(req.params.id)),
    Interview.find({ candidateId: req.params.id }).sort({ scheduledAt: -1 }),
    Document.find({ candidateId: req.params.id }).sort({ generatedAt: -1 }),
  ]);

  res.json({
    success: true,
    data: {
      candidate,
      timeline,
      interviews,
      documents,
      statusLabel: formatCandidateStatus(candidate.status),
    },
  });
});

export const updateCandidateStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const { status, reason } = req.body;
    const candidate = await Candidate.findById(req.params.id);

    if (!candidate) {
      throw new AppError("Candidate not found", 404, "NOT_FOUND");
    }

    assertStatusTransition(candidate.status, status);

    if (status === CandidateStatus.HIRED) {
      if (!candidate.offerDocumentIds.length) {
        throw new AppError(
          "Cannot mark as hired without generated offer documents",
          422,
          "INVALID_TRANSITION"
        );
      }
      candidate.hiredAt = new Date();
    }

    if (status === CandidateStatus.REJECTED) {
      if (!reason) {
        throw new AppError(
          "Rejection reason is required (min 10 characters)",
          400,
          "VALIDATION_ERROR"
        );
      }
      candidate.rejectionReason = reason;
      candidate.rejectedAt = new Date();
    }

    const previousStatus = candidate.status;
    candidate.status = status;
    candidate.lastActivityAt = new Date();
    await candidate.save();

    await createTimelineEvent({
      candidateId: candidate._id,
      type: TimelineEventType.STATUS_CHANGED,
      title: `Status changed to ${formatCandidateStatus(status)}`,
      description: reason,
      metadata: { from: previousStatus, to: status },
      actorType: ActorType.HR,
      actorId: req.user!.id,
    });

    const job = await Job.findById(candidate.jobId).select("title");
    void sendStatusUpdateEmail(
      candidate.name,
      candidate.email,
      job?.title ?? "your role",
      formatCandidateStatus(status),
      reason
    ).catch((err) => console.error("Failed to send status email:", err));

    res.json({ success: true, data: { candidate } });
  }
);

export const getCandidateMagicLink = asyncHandler(
  async (req: Request, res: Response) => {
    const candidate = await Candidate.findById(req.params.id);
    if (!candidate) {
      throw new AppError("Candidate not found", 404, "NOT_FOUND");
    }

    if (candidate.status !== CandidateStatus.APPLIED) {
      throw new AppError(
        "Magic link is only available before the candidate submits the form",
        422,
        "INVALID_TRANSITION"
      );
    }

    await MagicToken.deleteMany({
      candidateId: candidate._id,
      usedAt: { $exists: false },
    });

    const { magicLink, expiresAt } = await createMagicToken(
      candidate._id.toString()
    );

    res.json({
      success: true,
      data: { magicLink, expiresAt },
    });
  }
);

export const scheduleInterview = asyncHandler(
  async (req: Request, res: Response) => {
    const candidate = await Candidate.findById(req.params.id);
    if (!candidate) {
      throw new AppError("Candidate not found", 404, "NOT_FOUND");
    }

    if (candidate.status === CandidateStatus.APPLIED) {
      throw new AppError(
        "Candidate must submit application form before scheduling interview",
        422,
        "INVALID_TRANSITION"
      );
    }

    const scheduledAt = new Date(req.body.scheduledAt);
    const job = await Job.findById(candidate.jobId).select("title");
    const jobTitle = job?.title ?? "your role";

    let meetLink: string | undefined = req.body.meetLink;
    let googleCalendarEventId: string | undefined;
    let googleMeetError: string | undefined;
    let googleMeetRecommendation: string | undefined;

    if (!meetLink && isGoogleCalendarConfigured()) {
      if (!canAutoGenerateMeetLinks()) {
        const diagnostics = await getGoogleMeetDiagnostics();
        googleMeetError = diagnostics.issue ?? undefined;
        googleMeetRecommendation = diagnostics.recommendation ?? undefined;
      } else {
        try {
          const meetEvent = await createInterviewMeetEvent({
            summary: `${req.body.type} interview — ${candidate.name} (${jobTitle})`,
            description: [
              `Candidate: ${candidate.name} (${candidate.email})`,
              `Interviewer: ${req.body.interviewerName}`,
              req.body.notes ? `Notes: ${req.body.notes}` : "",
            ]
              .filter(Boolean)
              .join("\n"),
            startTime: scheduledAt,
            durationMinutes: req.body.durationMinutes,
            attendeeEmails: buildInterviewAttendeeEmails(
              candidate.email,
              req.body.interviewerName
            ),
          });

          if (meetEvent) {
            meetLink = meetEvent.meetLink;
            googleCalendarEventId = meetEvent.googleCalendarEventId;
          } else {
            const diagnostics = await getGoogleMeetDiagnostics();
            googleMeetError = diagnostics.issue ?? undefined;
            googleMeetRecommendation = diagnostics.recommendation ?? undefined;
          }
        } catch (error) {
          console.error("Failed to create Google Meet event:", error);
          googleMeetError = formatGoogleMeetError(error);
        }
      }
    }

    const interview = await Interview.create({
      candidateId: candidate._id,
      scheduledAt,
      type: req.body.type,
      interviewerName: req.body.interviewerName,
      notes: req.body.notes,
      meetLink,
      googleCalendarEventId,
      status: InterviewStatus.SCHEDULED,
      createdBy: req.user!.id,
    });

    if (candidate.status === CandidateStatus.FORM_SUBMITTED) {
      candidate.status = CandidateStatus.INTERVIEW_SCHEDULED;
    }

    candidate.lastActivityAt = new Date();
    await candidate.save();

    await createTimelineEvent({
      candidateId: candidate._id,
      type: TimelineEventType.INTERVIEW_SCHEDULED,
      title: "Interview scheduled",
      description: `${req.body.type} interview with ${req.body.interviewerName}`,
      metadata: {
        interviewId: interview._id,
        meetLink: interview.meetLink,
      },
      actorType: ActorType.HR,
      actorId: req.user!.id,
    });

    void sendInterviewScheduledEmail(
      candidate.name,
      candidate.email,
      jobTitle,
      interview.scheduledAt,
      interview.interviewerName,
      interview.type,
      interview.meetLink
    ).catch((err) => console.error("Failed to send interview email:", err));

    res.status(201).json({
      success: true,
      data: {
        meetLink: interview.meetLink ?? null,
        googleCalendarEventId: interview.googleCalendarEventId ?? null,
        interview,
        candidate,
        googleMeetIntegration: {
          configured: isGoogleCalendarConfigured(),
          meetLinkGenerated: Boolean(interview.meetLink && googleCalendarEventId),
          impersonationConfigured: Boolean(env.googleCalendarImpersonateEmail),
          oauthConfigured: Boolean(
            env.googleOauthClientId &&
              env.googleOauthClientSecret &&
              env.googleOauthRefreshToken
          ),
          error: googleMeetError ?? null,
          recommendation: googleMeetRecommendation ?? null,
        },
      },
    });
  }
);

export const generateOfferDocuments = asyncHandler(
  async (req: Request, res: Response) => {
    const candidate = await Candidate.findById(req.params.id).populate("jobId", "title");
    if (!candidate) {
      throw new AppError("Candidate not found", 404, "NOT_FOUND");
    }

    if (!canGenerateOffer(candidate.status)) {
      throw new AppError(
        "Offer documents can only be generated after interview is scheduled",
        422,
        "INVALID_TRANSITION"
      );
    }

    const completedInterview = await Interview.findOne({
      candidateId: candidate._id,
      status: InterviewStatus.COMPLETED,
    });

    if (!completedInterview) {
      throw new AppError(
        "At least one completed interview with feedback is required",
        422,
        "INVALID_TRANSITION"
      );
    }

    const metadata = {
      roleTitle: req.body.roleTitle,
      salary: req.body.salary,
      startDate: req.body.startDate,
      reportingManager: req.body.reportingManager,
      workLocation: req.body.location,
    };

    const [offerBuffer, ndaBuffer] = await Promise.all([
      generateOfferLetterPdf(candidate.name, metadata),
      generateNdaPdf(candidate.name),
    ]);

    const offerKey = buildStorageKey(
      candidate._id.toString(),
      "offer_letter",
      "offer-letter.pdf"
    );
    const ndaKey = buildStorageKey(
      candidate._id.toString(),
      "nda",
      "nda.pdf"
    );

    const [savedOfferKey, savedNdaKey] = await Promise.all([
      uploadFile(offerKey, offerBuffer, "application/pdf"),
      uploadFile(ndaKey, ndaBuffer, "application/pdf"),
    ]);

    const [offerDoc, ndaDoc] = await Promise.all([
      Document.create({
        candidateId: candidate._id,
        type: DocumentType.OFFER_LETTER,
        fileName: "offer-letter.pdf",
        mimeType: "application/pdf",
        sizeBytes: offerBuffer.length,
        storageKey: savedOfferKey,
        metadata,
        uploadedBy: req.user!.id,
      }),
      Document.create({
        candidateId: candidate._id,
        type: DocumentType.NDA,
        fileName: "nda.pdf",
        mimeType: "application/pdf",
        sizeBytes: ndaBuffer.length,
        storageKey: savedNdaKey,
        uploadedBy: req.user!.id,
      }),
    ]);

    candidate.offerDocumentIds.push(offerDoc._id, ndaDoc._id);
    candidate.status = CandidateStatus.OFFER_SENT;
    candidate.lastActivityAt = new Date();
    await candidate.save();

    await createTimelineEvent({
      candidateId: candidate._id,
      type: TimelineEventType.OFFER_GENERATED,
      title: "Offer documents generated",
      description: "Offer letter and NDA created",
      metadata: { documentIds: [offerDoc._id, ndaDoc._id] },
      actorType: ActorType.HR,
      actorId: req.user!.id,
    });

    const jobTitle =
      typeof candidate.jobId === "object" && candidate.jobId && "title" in candidate.jobId
        ? String((candidate.jobId as { title: string }).title)
        : "your role";

    void sendOfferSentEmail(candidate.name, candidate.email, jobTitle).catch(
      (err) => console.error("Failed to send offer email:", err)
    );

    res.status(201).json({
      success: true,
      data: {
        candidate,
        documents: [offerDoc, ndaDoc],
      },
    });
  }
);

export const listCandidateDocuments = asyncHandler(
  async (req: Request, res: Response) => {
    const documents = await Document.find({ candidateId: req.params.id }).sort({
      generatedAt: -1,
    });

    res.json({ success: true, data: { documents } });
  }
);
