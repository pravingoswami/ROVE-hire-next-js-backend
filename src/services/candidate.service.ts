import { Candidate } from "../models/candidate.model";
import { AppError } from "../utils/AppError";

export async function assertUniqueCandidateForJob(
  email: string,
  jobId: string
): Promise<void> {
  const existing = await Candidate.findOne({
    email: email.toLowerCase(),
    jobId,
  });

  if (existing) {
    throw new AppError(
      "A candidate with this email already exists for this job",
      409,
      "DUPLICATE_CANDIDATE"
    );
  }
}
