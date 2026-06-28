import fs from "fs/promises";
import path from "path";

import dotenv from "dotenv";

dotenv.config();

import { Types } from "mongoose";

import { connectDatabase, disconnectDatabase } from "../config/database";
import { env, isR2Configured, validateEnv } from "../config/env";
import { ensureDefaultHrUser } from "../controllers/auth.controller";
import { Candidate } from "../models/candidate.model";
import { Document } from "../models/document.model";
import { Interview } from "../models/interview.model";
import { Job } from "../models/job.model";
import { TimelineEvent } from "../models/timelineEvent.model";
import { User } from "../models/user.model";
import { MagicToken } from "../models/magicToken.model";
import { uploadFile, buildStorageKey } from "../services/storage.service";
import { generateNdaPdf, generateOfferLetterPdf } from "../services/pdf.service";
import { createMagicToken } from "../services/token.service";
import { createTimelineEvent } from "../services/timeline.service";
import {
  ActorType,
  CandidateStatus,
  DocumentType,
  InterviewRecommendation,
  InterviewStatus,
  InterviewType,
  JobStatus,
  TimelineEventType,
} from "../types/enums";

const OPEN_JOB_COUNT = 30;
const CLOSED_JOB_COUNT = 3;

const JOB_TITLES = [
  "Full Stack Developer",
  "Senior Frontend Engineer",
  "Backend Engineer",
  "DevOps Engineer",
  "Data Engineer",
  "Machine Learning Engineer",
  "Product Manager",
  "UX Designer",
  "QA Automation Engineer",
  "Mobile Developer",
  "Cloud Architect",
  "Security Engineer",
  "Technical Program Manager",
  "Site Reliability Engineer",
  "Business Analyst",
  "Scrum Master",
  "React Developer",
  "Node.js Developer",
  "Python Developer",
  "Java Developer",
  "iOS Developer",
  "Android Developer",
  "Database Administrator",
  "Network Engineer",
  "Content Strategist",
  "HR Business Partner",
  "Recruitment Specialist",
  "Sales Engineer",
  "Customer Success Manager",
  "Growth Marketing Manager",
  "Finance Analyst",
  "Legal Counsel",
  "Operations Manager",
];

const SKILL_POOL = [
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Node.js",
  "MongoDB",
  "PostgreSQL",
  "AWS",
  "Docker",
  "Kubernetes",
  "Python",
  "Java",
  "Go",
  "GraphQL",
  "REST APIs",
  "CI/CD",
  "Terraform",
  "Figma",
  "Agile",
  "System Design",
];

const FIRST_NAMES = [
  "Alex", "Priya", "Marcus", "Jordan", "Sam", "Taylor", "Riley", "Casey",
  "Morgan", "Avery", "Jamie", "Quinn", "Drew", "Blake", "Cameron", "Skyler",
  "Noah", "Emma", "Liam", "Olivia", "Ethan", "Sophia", "Arjun", "Ananya",
  "Wei", "Mei", "Carlos", "Sofia", "Daniel", "Hannah", "Ryan", "Nina",
];

const LAST_NAMES = [
  "Rivera", "Sharma", "Chen", "Lee", "Taylor", "Patel", "Kim", "Nguyen",
  "Brown", "Davis", "Wilson", "Martinez", "Anderson", "Thomas", "Jackson",
  "White", "Harris", "Clark", "Lewis", "Walker", "Hall", "Allen", "Young",
  "King", "Wright", "Scott", "Green", "Baker", "Adams", "Nelson", "Carter",
];

const CITIES = [
  "San Francisco", "New York", "Austin", "Seattle", "Boston", "Chicago",
  "Bengaluru", "Mumbai", "London", "Berlin", "Toronto", "Remote",
];

const ROLES = [
  "Software Engineer", "Senior Developer", "Tech Lead", "Engineering Manager",
  "Frontend Developer", "Backend Developer", "Full Stack Developer", "DevOps Engineer",
];

const INTERVIEWERS = [
  "Sarah Johnson", "Michael Brooks", "Emily Chen", "David Park", "Lisa Wong",
];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

function pickMany<T>(items: T[], count: number): T[] {
  const shuffled = [...items].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function buildJobDescription(title: string): string {
  return `We are hiring a ${title} to join our growing team at ROVE Hire. You will collaborate with product, design, and engineering to deliver high-quality solutions. This role offers strong ownership, mentorship, and the chance to impact our recruitment platform used by HR teams and candidates worldwide.`;
}

function randomStatus(): CandidateStatus {
  const roll = Math.random();
  if (roll < 0.2) return CandidateStatus.APPLIED;
  if (roll < 0.4) return CandidateStatus.FORM_SUBMITTED;
  if (roll < 0.55) return CandidateStatus.INTERVIEW_SCHEDULED;
  if (roll < 0.7) return CandidateStatus.OFFER_SENT;
  if (roll < 0.82) return CandidateStatus.HIRED;
  return CandidateStatus.REJECTED;
}

async function seedUpload(key: string, buffer: Buffer, mimeType: string): Promise<string> {
  const useLocal = process.env.SEED_USE_LOCAL === "true" || !isR2Configured();

  if (!useLocal) {
    try {
      return await uploadFile(key, buffer, mimeType);
    } catch {
      console.warn("R2 upload failed during seed, falling back to local storage");
    }
  }

  const prefix = env.r2KeyPrefix ? `${env.r2KeyPrefix}/` : "";
  const storageKey = key.startsWith(prefix) ? key : `${prefix}${key}`;
  const filePath = path.join(
    process.cwd(),
    env.uploadsDir,
    storageKey.replace(/\//g, path.sep)
  );
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, buffer);
  return storageKey;
}

async function createMinimalPdf(label: string): Promise<Buffer> {
  const { generateOfferLetterPdf: genPdf } = await import("../services/pdf.service");
  return genPdf("Seed Candidate", {
    roleTitle: label,
    salary: { currency: "USD", amount: 100000 },
    startDate: "2026-08-01",
    reportingManager: "Jane Smith",
    workLocation: "Remote",
  });
}

async function seed(): Promise<void> {
  validateEnv();
  await connectDatabase();
  await ensureDefaultHrUser();

  const hrUser = await User.findOne({ email: "hr@rovehire.demo" });
  if (!hrUser) {
    throw new Error("HR user not found after seed setup");
  }

  const hrUserId = hrUser._id;

  console.log("Clearing existing seed data...");
  await Promise.all([
    TimelineEvent.deleteMany({}),
    MagicToken.deleteMany({}),
    Interview.deleteMany({}),
    Document.deleteMany({}),
    Candidate.deleteMany({}),
    Job.deleteMany({}),
  ]);

  const shuffledTitles = [...JOB_TITLES].sort(() => Math.random() - 0.5);
  const jobDocs = [
    ...Array.from({ length: OPEN_JOB_COUNT }, (_, i) => ({
      title: shuffledTitles[i % shuffledTitles.length] + (i >= JOB_TITLES.length ? ` (${i + 1})` : ""),
      description: buildJobDescription(shuffledTitles[i % shuffledTitles.length]!),
      requiredSkills: pickMany(SKILL_POOL, randomInt(3, 6)),
      status: JobStatus.OPEN,
      createdBy: hrUserId,
      candidateCount: 0,
    })),
    ...Array.from({ length: CLOSED_JOB_COUNT }, (_, i) => ({
      title: `Closed — ${pick(JOB_TITLES)} (${i + 1})`,
      description: buildJobDescription(pick(JOB_TITLES)),
      requiredSkills: pickMany(SKILL_POOL, randomInt(3, 5)),
      status: JobStatus.CLOSED,
      createdBy: hrUserId,
      candidateCount: 0,
    })),
  ];

  const jobs = await Job.insertMany(jobDocs);
  const openJobs = jobs.filter((j) => j.status === JobStatus.OPEN);

  console.log(`Created ${jobs.length} jobs (${openJobs.length} open, ${CLOSED_JOB_COUNT} closed)`);

  const usedEmails = new Set<string>();
  let candidateTotal = 0;

  async function seedCandidate(input: {
    name: string;
    email: string;
    jobId: Types.ObjectId;
    jobTitle: string;
    status: CandidateStatus;
    rejectionReason?: string;
  }) {
    const formData =
      input.status !== CandidateStatus.APPLIED
        ? {
            phone: `+1 555-${String(randomInt(1000, 9999))}`,
            location: pick(CITIES),
            currentRole: pick(ROLES),
            noticePeriod: pick(["Immediate", "2 weeks", "30 days", "1 month"]),
            salaryExpectation: {
              currency: pick(["USD", "INR", "EUR"]),
              amount: randomInt(80000, 200000),
            },
            linkedInUrl: `https://linkedin.com/in/${input.email.split("@")[0]}`,
          }
        : undefined;

    const candidate = await Candidate.create({
      name: input.name,
      email: input.email,
      jobId: input.jobId,
      status: input.status,
      lastActivityAt: new Date(Date.now() - randomInt(0, 30) * 24 * 60 * 60 * 1000),
      createdBy: hrUserId,
      offerDocumentIds: [],
      ...formData,
      rejectionReason: input.rejectionReason,
      rejectedAt: input.rejectionReason ? new Date() : undefined,
      hiredAt: input.status === CandidateStatus.HIRED ? new Date() : undefined,
    });

    const resumeBuffer = await createMinimalPdf(input.jobTitle);
    const storageKey = buildStorageKey(
      candidate._id.toString(),
      "resume",
      `${input.name.replace(/\s/g, "-").toLowerCase()}-resume.pdf`
    );
    const savedResumeKey = await seedUpload(storageKey, resumeBuffer, "application/pdf");

    const resumeDoc = await Document.create({
      candidateId: candidate._id,
      type: DocumentType.RESUME,
      fileName: "resume.pdf",
      mimeType: "application/pdf",
      sizeBytes: resumeBuffer.length,
      storageKey: savedResumeKey,
      uploadedBy: hrUserId,
    });

    candidate.resumeDocumentId = resumeDoc._id;

    await createTimelineEvent({
      candidateId: candidate._id,
      type: TimelineEventType.CANDIDATE_CREATED,
      title: "Candidate added",
      actorType: ActorType.HR,
      actorId: hrUserId,
    });

    if (input.status === CandidateStatus.APPLIED && Math.random() < 0.4) {
      await createMagicToken(candidate._id.toString());
    }

    if (input.status !== CandidateStatus.APPLIED) {
      await createTimelineEvent({
        candidateId: candidate._id,
        type: TimelineEventType.APPLICATION_SUBMITTED,
        title: "Application submitted",
        actorType: ActorType.CANDIDATE,
      });
    }

    const needsInterview = [
      CandidateStatus.INTERVIEW_SCHEDULED,
      CandidateStatus.OFFER_SENT,
      CandidateStatus.HIRED,
    ].includes(input.status);

    const isCompleted = [
      CandidateStatus.OFFER_SENT,
      CandidateStatus.HIRED,
    ].includes(input.status);

    if (needsInterview) {
      const interview = await Interview.create({
        candidateId: candidate._id,
        scheduledAt: new Date(Date.now() + randomInt(1, 14) * 24 * 60 * 60 * 1000),
        type: pick([InterviewType.SCREENING, InterviewType.TECHNICAL]),
        interviewerName: pick(INTERVIEWERS),
        notes: "Interview scheduled during seed",
        meetLink: "https://meet.google.com/abc-defg-hij",
        status: isCompleted ? InterviewStatus.COMPLETED : InterviewStatus.SCHEDULED,
        feedback: isCompleted
          ? {
              recommendation: InterviewRecommendation.HIRE,
              note: "Positive interview feedback from seed data",
              recordedBy: hrUserId,
              recordedAt: new Date(),
            }
          : undefined,
        createdBy: hrUserId,
      });

      await createTimelineEvent({
        candidateId: candidate._id,
        type: TimelineEventType.INTERVIEW_SCHEDULED,
        title: "Interview scheduled",
        actorType: ActorType.HR,
        actorId: hrUserId,
        metadata: { interviewId: interview._id },
      });

      if (isCompleted) {
        await createTimelineEvent({
          candidateId: candidate._id,
          type: TimelineEventType.INTERVIEW_COMPLETED,
          title: "Interview completed",
          actorType: ActorType.HR,
          actorId: hrUserId,
        });
      }
    }

    if ([CandidateStatus.OFFER_SENT, CandidateStatus.HIRED].includes(input.status)) {
      const metadata = {
        roleTitle: input.jobTitle,
        salary: { currency: "USD", amount: randomInt(90000, 180000) },
        startDate: "2026-08-01",
        reportingManager: pick(INTERVIEWERS),
        workLocation: pick(CITIES),
      };

      const [offerBuffer, ndaBuffer] = await Promise.all([
        generateOfferLetterPdf(input.name, metadata),
        generateNdaPdf(input.name),
      ]);

      const offerKey = buildStorageKey(
        candidate._id.toString(),
        "offer_letter",
        "offer-letter.pdf"
      );
      const ndaKey = buildStorageKey(candidate._id.toString(), "nda", "nda.pdf");

      const [savedOfferKey, savedNdaKey] = await Promise.all([
        seedUpload(offerKey, offerBuffer, "application/pdf"),
        seedUpload(ndaKey, ndaBuffer, "application/pdf"),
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
          uploadedBy: hrUserId,
        }),
        Document.create({
          candidateId: candidate._id,
          type: DocumentType.NDA,
          fileName: "nda.pdf",
          mimeType: "application/pdf",
          sizeBytes: ndaBuffer.length,
          storageKey: savedNdaKey,
          uploadedBy: hrUserId,
        }),
      ]);

      candidate.offerDocumentIds = [offerDoc._id, ndaDoc._id];

      await createTimelineEvent({
        candidateId: candidate._id,
        type: TimelineEventType.OFFER_GENERATED,
        title: "Offer documents generated",
        actorType: ActorType.HR,
        actorId: hrUserId,
      });
    }

    await candidate.save();
    await Job.findByIdAndUpdate(input.jobId, { $inc: { candidateCount: 1 } });
    candidateTotal += 1;
  }

  // Named demo candidates on first open job (assignment spec)
  const featuredJob = openJobs[0]!;
  const demoCandidates = [
    { name: "Alex Rivera", email: "alex.rivera@example.com", status: CandidateStatus.APPLIED },
    { name: "Priya Sharma", email: "priya.sharma@example.com", status: CandidateStatus.FORM_SUBMITTED },
    { name: "Marcus Chen", email: "marcus.chen@example.com", status: CandidateStatus.INTERVIEW_SCHEDULED },
  ];

  for (const demo of demoCandidates) {
    usedEmails.add(`${demo.email}:${featuredJob._id.toString()}`);
    await seedCandidate({
      ...demo,
      jobId: featuredJob._id,
      jobTitle: featuredJob.title,
      rejectionReason:
        demo.status === CandidateStatus.REJECTED
          ? "Did not meet role requirements"
          : undefined,
    });
  }

  // Random candidates across all open jobs
  for (const job of openJobs) {
    const candidatesForJob = job._id.equals(featuredJob._id)
      ? randomInt(1, 3)
      : randomInt(2, 5);

    for (let i = 0; i < candidatesForJob; i++) {
      const firstName = pick(FIRST_NAMES);
      const lastName = pick(LAST_NAMES);
      const name = `${firstName} ${lastName}`;
      let email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${randomInt(1000, 9999)}@example.com`;
      const emailKey = `${email}:${job._id.toString()}`;

      if (usedEmails.has(emailKey)) {
        email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${randomInt(10000, 99999)}@example.com`;
      }
      usedEmails.add(`${email}:${job._id.toString()}`);

      const status = randomStatus();
      await seedCandidate({
        name,
        email,
        jobId: job._id,
        jobTitle: job.title,
        status,
        rejectionReason:
          status === CandidateStatus.REJECTED
            ? pick([
                "Insufficient experience for the role",
                "Skills mismatch with job requirements",
                "Position filled by another candidate",
                "Did not pass technical interview",
              ])
            : undefined,
      });
    }
  }

  // A few candidates on closed jobs
  const closedJobs = jobs.filter((j) => j.status === JobStatus.CLOSED);
  for (const job of closedJobs) {
    await seedCandidate({
      name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      email: `closed.job.${randomInt(1000, 9999)}@example.com`,
      jobId: job._id,
      jobTitle: job.title,
      status: pick([CandidateStatus.REJECTED, CandidateStatus.FORM_SUBMITTED]),
      rejectionReason: "Job posting closed",
    });
  }

  console.log("Seed completed successfully");
  console.log(`Jobs: ${jobs.length} (${openJobs.length} open)`);
  console.log(`Candidates: ${candidateTotal}`);
  console.log("HR login: hr@rovehire.demo / RoveHire2026!");
  await disconnectDatabase();
}

seed().catch(async (error) => {
  console.error("Seed failed:", error);
  await disconnectDatabase();
  process.exit(1);
});
