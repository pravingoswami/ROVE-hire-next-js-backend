import { Router } from "express";

import {
  createJob,
  deleteJob,
  getJob,
  listJobs,
  listPublicJobs,
  updateJob,
} from "../controllers/job.controller";
import { authenticate } from "../middleware/auth.middleware";
import { validateBody } from "../middleware/validate.middleware";
import { createJobSchema, updateJobSchema } from "../validators/schemas";

const router = Router();

router.get("/public", listPublicJobs);

router.use(authenticate);

router.get("/", listJobs);
router.post("/", validateBody(createJobSchema), createJob);
router.get("/:id", getJob);
router.patch("/:id", validateBody(updateJobSchema), updateJob);
router.delete("/:id", deleteJob);

export default router;
