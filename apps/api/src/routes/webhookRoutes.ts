/**
 * Webhook Routes
 */

import { Router } from "express";
import { revenuecatWebhook } from "../controllers/revenuecatWebhookController.js";

const router = Router();

router.post("/revenuecat", revenuecatWebhook);

export default router;
