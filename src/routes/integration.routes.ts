import { Router } from "express";

import { getGoogleMeetIntegration } from "../controllers/integration.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

router.use(authenticate);

router.get("/google-meet", getGoogleMeetIntegration);

export default router;
