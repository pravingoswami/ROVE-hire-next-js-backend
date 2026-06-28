import { Request, Response } from "express";

import { Candidate } from "../models/candidate.model";
import { Job } from "../models/job.model";
import { JobStatus } from "../types/enums";
import { AppError } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";
import {
  buildPaginationMeta,
  parseSort,
} from "../utils/pagination";
import {
  listJobsQuerySchema,
  listPublicJobsQuerySchema,
} from "../validators/schemas";

export const listPublicJobs = asyncHandler(async (req: Request, res: Response) => {
  const { search, page, limit, sort } = listPublicJobsQuerySchema.parse(req.query);

  const filter: Record<string, unknown> = { status: JobStatus.OPEN };
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ title: regex }, { requiredSkills: regex }];
  }

  const skip = (page - 1) * limit;

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .sort(parseSort(sort))
      .skip(skip)
      .limit(limit)
      .select("title description requiredSkills status candidateCount createdAt"),
    Job.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: { jobs },
    meta: buildPaginationMeta(page, limit, total),
  });
});

export const listJobs = asyncHandler(async (req: Request, res: Response) => {
  const { status, search, page, limit, sort } = listJobsQuerySchema.parse(req.query);

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ title: regex }, { requiredSkills: regex }];
  }

  const skip = (page - 1) * limit;

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .sort(parseSort(sort))
      .skip(skip)
      .limit(limit)
      .populate("createdBy", "name email"),
    Job.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: { jobs },
    meta: buildPaginationMeta(page, limit, total),
  });
});

export const createJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.create({
    ...req.body,
    status: req.body.status ?? JobStatus.OPEN,
    createdBy: req.user!.id,
  });

  res.status(201).json({ success: true, data: { job } });
});

export const getJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id).populate(
    "createdBy",
    "name email"
  );

  if (!job) {
    throw new AppError("Job not found", 404, "NOT_FOUND");
  }

  res.json({ success: true, data: { job } });
});

export const updateJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!job) {
    throw new AppError("Job not found", 404, "NOT_FOUND");
  }

  res.json({ success: true, data: { job } });
});

export const deleteJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);

  if (!job) {
    throw new AppError("Job not found", 404, "NOT_FOUND");
  }

  if (job.candidateCount > 0) {
    throw new AppError(
      "Cannot delete a job that has candidates. Close the job instead.",
      409,
      "JOB_HAS_CANDIDATES"
    );
  }

  await Job.findByIdAndDelete(req.params.id);

  res.json({
    success: true,
    data: { message: "Job deleted successfully", jobId: req.params.id },
  });
});
