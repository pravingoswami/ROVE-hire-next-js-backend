import { Router } from "express";

import { downloadDocument } from "../controllers/document.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

router.use(authenticate);

router.get("/:id/download", downloadDocument);

export default router;
