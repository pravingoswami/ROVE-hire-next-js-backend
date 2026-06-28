import { CandidateStatus, TERMINAL_CANDIDATE_STATUSES } from "../types/enums";
import { AppError } from "../utils/AppError";

const ALLOWED_TRANSITIONS: Record<CandidateStatus, CandidateStatus[]> = {
  [CandidateStatus.APPLIED]: [
    CandidateStatus.FORM_SUBMITTED,
    CandidateStatus.REJECTED,
  ],
  [CandidateStatus.FORM_SUBMITTED]: [
    CandidateStatus.INTERVIEW_SCHEDULED,
    CandidateStatus.REJECTED,
  ],
  [CandidateStatus.INTERVIEW_SCHEDULED]: [
    CandidateStatus.OFFER_SENT,
    CandidateStatus.REJECTED,
  ],
  [CandidateStatus.OFFER_SENT]: [
    CandidateStatus.HIRED,
    CandidateStatus.REJECTED,
  ],
  [CandidateStatus.HIRED]: [],
  [CandidateStatus.REJECTED]: [],
};

export function assertStatusTransition(
  currentStatus: CandidateStatus,
  nextStatus: CandidateStatus
): void {
  if (TERMINAL_CANDIDATE_STATUSES.has(currentStatus)) {
    throw new AppError(
      `Cannot change status from terminal state: ${currentStatus}`,
      422,
      "INVALID_TRANSITION"
    );
  }

  const allowed = ALLOWED_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      `Invalid status transition from ${currentStatus} to ${nextStatus}`,
      422,
      "INVALID_TRANSITION"
    );
  }
}

export function canGenerateOffer(status: CandidateStatus): boolean {
  return (
    status === CandidateStatus.INTERVIEW_SCHEDULED ||
    status === CandidateStatus.OFFER_SENT
  );
}

export function formatCandidateStatus(status: CandidateStatus): string {
  const labels: Record<CandidateStatus, string> = {
    [CandidateStatus.APPLIED]: "Applied",
    [CandidateStatus.FORM_SUBMITTED]: "Form Submitted",
    [CandidateStatus.INTERVIEW_SCHEDULED]: "Interview Scheduled",
    [CandidateStatus.OFFER_SENT]: "Offer Sent",
    [CandidateStatus.HIRED]: "Hired",
    [CandidateStatus.REJECTED]: "Rejected",
  };
  return labels[status];
}
