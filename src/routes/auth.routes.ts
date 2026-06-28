import { Router } from "express";

import { getMe, login, logout } from "../controllers/auth.controller";
import { authenticate } from "../middleware/auth.middleware";
import { validateBody } from "../middleware/validate.middleware";
import { loginSchema } from "../validators/schemas";

const router = Router();

router.post("/login", validateBody(loginSchema), login);
router.post("/logout", authenticate, logout);
router.get("/me", authenticate, getMe);

export default router;
