/**
 * Usage Controller
 * 利用回数取得（残り回数表示用）
 */

import { Request, Response } from "express";
import {
  DAILY_AD_UNLOCK_LIMIT,
  DAILY_BASE_LIMIT,
} from "../config/usageLimits.js";
import * as usageService from "../services/usageService.js";

/**
 * GET /api/usage
 * 今日のスキャン・レシピの利用状況（残り回数）を返す
 */
export async function getUsage(req: Request, res: Response): Promise<void> {
  const identifier = req.usageIdentifier ?? "guest:unknown";
  const isPaid = req.usageIsPaid ?? false;

  if (isPaid) {
    res.json({
      success: true,
      data: {
        scan: {
          remaining: -1,
          base: 0,
          reward: 0,
          limit: DAILY_BASE_LIMIT,
          adUnlockRemaining: -1,
          adUnlockLimit: DAILY_AD_UNLOCK_LIMIT,
        },
        recipe: {
          remaining: -1,
          base: 0,
          reward: 0,
          limit: DAILY_BASE_LIMIT,
          adUnlockRemaining: -1,
          adUnlockLimit: DAILY_AD_UNLOCK_LIMIT,
        },
      },
    });
    return;
  }

  const usage = await usageService.getUsage(identifier);
  const scanRemaining = Math.max(0, DAILY_BASE_LIMIT - usage.scanBase);
  const recipeRemaining = Math.max(0, DAILY_BASE_LIMIT - usage.recipeBase);

  res.json({
    success: true,
    data: {
      scan: {
        remaining: scanRemaining,
        base: usage.scanBase,
        reward: usage.scanReward,
        limit: DAILY_BASE_LIMIT,
        adUnlockRemaining: Math.max(
          0,
          DAILY_AD_UNLOCK_LIMIT - usage.scanReward
        ),
        adUnlockLimit: DAILY_AD_UNLOCK_LIMIT,
      },
      recipe: {
        remaining: recipeRemaining,
        base: usage.recipeBase,
        reward: usage.recipeReward,
        limit: DAILY_BASE_LIMIT,
        adUnlockRemaining: Math.max(
          0,
          DAILY_AD_UNLOCK_LIMIT - usage.recipeReward
        ),
        adUnlockLimit: DAILY_AD_UNLOCK_LIMIT,
      },
    },
  });
}
