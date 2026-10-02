/**
 * Subscription Routes
 */

import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { verify, status } from "../controllers/subscriptionController.js";

const router = Router();

router.post("/verify", authenticate, verify);
router.get("/status", authenticate, status);

export default router;
