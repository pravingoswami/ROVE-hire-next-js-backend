export enum UserRole {
  HR_ADMIN = "hr_admin",
}

export enum JobStatus {
  OPEN = "open",
  CLOSED = "closed",
}

export enum CandidateStatus {
  APPLIED = "applied",
  FORM_SUBMITTED = "form_submitted",
  INTERVIEW_SCHEDULED = "interview_scheduled",
  OFFER_SENT = "offer_sent",
  HIRED = "hired",
  REJECTED = "rejected",
}

export enum InterviewType {
  SCREENING = "screening",
  TECHNICAL = "technical",
}

export enum InterviewStatus {
  SCHEDULED = "scheduled",
  COMPLETED = "completed",
}

export enum InterviewRecommendation {
  HIRE = "hire",
  NO_HIRE = "no_hire",
  MAYBE = "maybe",
}

export enum DocumentType {
  RESUME = "resume",
  OFFER_LETTER = "offer_letter",
  NDA = "nda",
}

export enum TimelineEventType {
  CANDIDATE_CREATED = "candidate_created",
  APPLICATION_SUBMITTED = "application_submitted",
  INTERVIEW_SCHEDULED = "interview_scheduled",
  INTERVIEW_COMPLETED = "interview_completed",
  OFFER_GENERATED = "offer_generated",
  STATUS_CHANGED = "status_changed",
  DOCUMENT_UPLOADED = "document_uploaded",
}

export enum ActorType {
  HR = "hr",
  CANDIDATE = "candidate",
  SYSTEM = "system",
}

export const TERMINAL_CANDIDATE_STATUSES = new Set([
  CandidateStatus.HIRED,
  CandidateStatus.REJECTED,
]);
