import { z } from "zod";

import {
  CandidateStatus,
  InterviewRecommendation,
  InterviewStatus,
  InterviewType,
  JobStatus,
} from "../types/enums";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const createJobSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(20),
  requiredSkills: z.array(z.string().min(1)).default([]),
  status: z.nativeEnum(JobStatus).optional(),
});

export const updateJobSchema = createJobSchema.partial();

export const createCandidateSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  jobId: z.string().min(1),
});

export const updateCandidateStatusSchema = z.object({
  status: z.enum([CandidateStatus.HIRED, CandidateStatus.REJECTED]),
  reason: z.string().min(10).optional(),
});

export const applicationFormSchema = z.object({
  phone: z.string().min(8),
  location: z.string().min(2),
  currentRole: z.string().min(2),
  noticePeriod: z.string().min(1),
  salaryExpectation: z.object({
    currency: z.string().min(3).max(3),
    amount: z.number().positive(),
  }),
  linkedInUrl: z.string().url().optional(),
});

export const scheduleInterviewSchema = z.object({
  scheduledAt: z.string().datetime(),
  type: z.nativeEnum(InterviewType),
  interviewerName: z.string().min(2),
  notes: z.string().optional(),
  meetLink: z.string().url().optional(),
  durationMinutes: z.number().int().min(15).max(240).optional(),
});

export const completeInterviewSchema = z.object({
  recommendation: z.nativeEnum(InterviewRecommendation),
  note: z.string().min(5).max(2000),
});

export const generateOfferSchema = z.object({
  roleTitle: z.string().min(2),
  salary: z.object({
    currency: z.string().min(3).max(3),
    amount: z.number().positive(),
  }),
  startDate: z.string().min(1),
  reportingManager: z.string().min(2),
  location: z.string().min(2),
});

export const listCandidatesQuerySchema = z.object({
  status: z.nativeEnum(CandidateStatus).optional(),
  search: z.string().optional(),
  jobId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().default("-lastActivityAt"),
});

export const listJobsQuerySchema = z.object({
  status: z.nativeEnum(JobStatus).optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().default("-createdAt"),
});

export const listPublicJobsQuerySchema = z.object({
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().default("-createdAt"),
});

export const listInterviewsQuerySchema = z.object({
  status: z.nativeEnum(InterviewStatus).optional(),
  candidateId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().default("scheduledAt"),
});
