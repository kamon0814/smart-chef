/**
 * Recipe Routes
 * レシピ関連のルート
 * generate/suggest は認証任意（ゲストは IP 単位で回数制限）
 */

import { Router } from "express";
import * as recipeController from "../controllers/recipeController.js";
import {
  attachUsageIdentity,
  authenticate,
  optionalAuthenticate,
} from "../middleware/auth.js";
import { aiLimiter } from "../middleware/rateLimit.js";

const router = Router();

/**
 * POST /api/recipes/generate
 * レシピを生成（無料3回/日＋広告で最大2回追加）
 */
router.post(
  "/generate",
  optionalAuthenticate,
  attachUsageIdentity,
  aiLimiter,
  recipeController.generateRecipe
);

/**
 * POST /api/recipes/suggest
 * 複数のレシピを提案（無料3回/日＋広告で最大2回追加）
 */
router.post(
  "/suggest",
  optionalAuthenticate,
  attachUsageIdentity,
  aiLimiter,
  recipeController.suggestRecipes
);

/**
 * GET /api/recipes/saved
 * 保存レシピ一覧（認証必須）
 */
router.get("/saved", authenticate, recipeController.getSavedRecipes);

/**
 * POST /api/recipes/saved
 * レシピを保存
 */
router.post(
  "/saved",
  authenticate,
  attachUsageIdentity,
  recipeController.saveRecipe
);

/**
 * DELETE /api/recipes/saved/:id
 * 保存解除
 */
router.delete(
  "/saved/:id",
  authenticate,
  attachUsageIdentity,
  recipeController.unsaveRecipe
);

export default router;
