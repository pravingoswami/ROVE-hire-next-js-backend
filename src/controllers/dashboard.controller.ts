import { Request, Response } from "express";

import { getDatabaseStatus } from "../config/database";
import { getStorageMode } from "../config/env";
import { Candidate } from "../models/candidate.model";
import { Interview } from "../models/interview.model";
import { Job } from "../models/job.model";
import {
  CandidateStatus,
  InterviewStatus,
  JobStatus,
} from "../types/enums";
import { asyncHandler } from "../utils/asyncHandler";

export const getDashboard = asyncHandler(async (_req: Request, res: Response) => {
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    totalCandidates,
    totalJobs,
    openJobs,
    closedJobs,
    statusCounts,
    interviewCounts,
    upcomingInterviews,
    recentCandidates,
  ] = await Promise.all([
    Candidate.countDocuments(),
    Job.countDocuments(),
    Job.countDocuments({ status: JobStatus.OPEN }),
    Job.countDocuments({ status: JobStatus.CLOSED }),
    Candidate.aggregate<{ _id: CandidateStatus; count: number }>([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Interview.aggregate<{ _id: InterviewStatus; count: number }>([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Interview.countDocuments({
      status: InterviewStatus.SCHEDULED,
      scheduledAt: { $gte: now, $lte: weekAhead },
    }),
    Candidate.find()
      .sort({ lastActivityAt: -1 })
      .limit(5)
      .populate("jobId", "title status")
      .select("name email status lastActivityAt jobId"),
  ]);

  const candidatesByStatus = Object.values(CandidateStatus).reduce(
    (acc, status) => {
      acc[status] = 0;
      return acc;
    },
    {} as Record<CandidateStatus, number>
  );

  for (const row of statusCounts) {
    candidatesByStatus[row._id] = row.count;
  }

  const interviewsByStatus = {
    [InterviewStatus.SCHEDULED]: 0,
    [InterviewStatus.COMPLETED]: 0,
  };

  for (const row of interviewCounts) {
    interviewsByStatus[row._id] = row.count;
  }

  const pendingApplications = candidatesByStatus[CandidateStatus.APPLIED];
  const activePipeline =
    totalCandidates -
    candidatesByStatus[CandidateStatus.HIRED] -
    candidatesByStatus[CandidateStatus.REJECTED];

  res.json({
    success: true,
    data: {
      overview: {
        totalCandidates,
        totalJobs,
        openJobs,
        closedJobs,
        upcomingInterviews,
        pendingApplications,
        activePipeline,
        offersPending: candidatesByStatus[CandidateStatus.OFFER_SENT],
        hiredCount: candidatesByStatus[CandidateStatus.HIRED],
        rejectedCount: candidatesByStatus[CandidateStatus.REJECTED],
      },
      candidatesByStatus,
      jobsByStatus: {
        open: openJobs,
        closed: closedJobs,
      },
      interviewsByStatus,
      pipelineStages: [
        {
          key: CandidateStatus.APPLIED,
          label: "Applied",
          count: candidatesByStatus[CandidateStatus.APPLIED],
        },
        {
          key: CandidateStatus.FORM_SUBMITTED,
          label: "Form Submitted",
          count: candidatesByStatus[CandidateStatus.FORM_SUBMITTED],
        },
        {
          key: CandidateStatus.INTERVIEW_SCHEDULED,
          label: "Interview Scheduled",
          count: candidatesByStatus[CandidateStatus.INTERVIEW_SCHEDULED],
        },
        {
          key: CandidateStatus.OFFER_SENT,
          label: "Offer Sent",
          count: candidatesByStatus[CandidateStatus.OFFER_SENT],
        },
        {
          key: CandidateStatus.HIRED,
          label: "Hired",
          count: candidatesByStatus[CandidateStatus.HIRED],
        },
        {
          key: CandidateStatus.REJECTED,
          label: "Rejected",
          count: candidatesByStatus[CandidateStatus.REJECTED],
        },
      ],
      recentCandidates,
      system: {
        database: getDatabaseStatus(),
        storage: getStorageMode(),
      },
    },
  });
});
