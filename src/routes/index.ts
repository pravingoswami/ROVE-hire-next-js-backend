import { Router } from "express";

import applicationRoutes from "./application.routes";
import authRoutes from "./auth.routes";
import candidateRoutes from "./candidate.routes";
import dashboardRoutes from "./dashboard.routes";
import documentRoutes from "./document.routes";
import interviewRoutes from "./interview.routes";
import integrationRoutes from "./integration.routes";
import jobRoutes from "./job.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/jobs", jobRoutes);
router.use("/candidates", candidateRoutes);
router.use("/interviews", interviewRoutes);
router.use("/integrations", integrationRoutes);
router.use("/apply", applicationRoutes);
router.use("/documents", documentRoutes);

export default router;
