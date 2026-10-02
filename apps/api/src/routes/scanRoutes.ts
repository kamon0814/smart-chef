/**
 * Scan Routes
 * AI画像認識（食材スキャン）のルート
 * 認証は任意（ゲストは IP 単位で回数制限）
 */

import express from "express";
import * as scanController from "../controllers/scanController.js";
import {
  attachUsageIdentity,
  optionalAuthenticate,
} from "../middleware/auth.js";
import { aiLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validation.js";

const router = express.Router();

// POST /api/scan/ingredients - 食材をスキャン（認証任意・無料3回/日＋広告で最大2回追加）
router.post(
  "/ingredients",
  optionalAuthenticate,
  attachUsageIdentity,
  aiLimiter,
  validateBody(scanController.scanIngredientsSchema),
  scanController.scanIngredients
);

export default router;
