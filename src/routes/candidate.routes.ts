import { Router } from "express";

import {
  createCandidate,
  generateOfferDocuments,
  getCandidate,
  getCandidateMagicLink,
  listCandidateDocuments,
  listCandidates,
  scheduleInterview,
  updateCandidateStatus,
} from "../controllers/candidate.controller";
import { authenticate } from "../middleware/auth.middleware";
import {
  handleMulterError,
  uploadResume,
} from "../middleware/upload.middleware";
import { validateBody } from "../middleware/validate.middleware";
import {
  createCandidateSchema,
  generateOfferSchema,
  scheduleInterviewSchema,
  updateCandidateStatusSchema,
} from "../validators/schemas";

const router = Router();

router.use(authenticate);

router.get("/", listCandidates);
router.post(
  "/",
  uploadResume.single("resume"),
  handleMulterError,
  validateBody(createCandidateSchema),
  createCandidate,
);
router.get("/:id", getCandidate);
router.patch(
  "/:id/status",
  validateBody(updateCandidateStatusSchema),
  updateCandidateStatus,
);
router.get("/:id/magic-link", getCandidateMagicLink);
router.post(
  "/:id/interviews",
  validateBody(scheduleInterviewSchema),
  scheduleInterview,
);
router.post(
  "/:id/documents/generate",
  validateBody(generateOfferSchema),
  generateOfferDocuments,
);
router.get("/:id/documents", listCandidateDocuments);

export default router;
