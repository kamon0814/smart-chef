/**
 * Usage Routes
 * 利用回数取得（認証任意）
 */

import { Router } from "express";
import * as usageController from "../controllers/usageController.js";
import {
  attachUsageIdentity,
  optionalAuthenticate,
} from "../middleware/auth.js";

const router = Router();

router.get(
  "/",
  optionalAuthenticate,
  attachUsageIdentity,
  usageController.getUsage
);

export default router;
