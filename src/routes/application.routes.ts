import { Router } from "express";

import {
  getApplicationForm,
  submitApplicationForm,
} from "../controllers/application.controller";
import { validateBody } from "../middleware/validate.middleware";
import { applicationFormSchema } from "../validators/schemas";

const router = Router();

router.get("/:token", getApplicationForm);
router.post("/:token", validateBody(applicationFormSchema), submitApplicationForm);

export default router;
