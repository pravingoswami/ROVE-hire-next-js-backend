import { Router } from "express";

import {
  completeInterview,
  getInterview,
  listInterviews,
} from "../controllers/interview.controller";
import { authenticate } from "../middleware/auth.middleware";
import { validateBody } from "../middleware/validate.middleware";
import { completeInterviewSchema } from "../validators/schemas";

const router = Router();

router.use(authenticate);

router.get("/", listInterviews);
router.get("/:id", getInterview);
router.patch(
  "/:id/complete",
  validateBody(completeInterviewSchema),
  completeInterview
);

export default router;
