/**
 * Subscription Controller
 * サブスクリプション検証・ステータス取得
 */

import type { Request, Response } from "express";
import * as subscriptionService from "../services/subscriptionService.js";

/**
 * POST /api/subscription/verify
 * クライアントからデータは受け取らず、userId でRevenueCat APIをサーバーサイド検証
 */
export async function verify(req: Request, res: Response): Promise<void> {
  const userId = req.user?.userId;
  if (!userId) {
    res.status(401).json({ success: false, error: "Unauthorized" });
    return;
  }

  try {
    const result = await subscriptionService.verifyAndSync(userId);
    res.json({
      success: true,
      data: {
        isPremium: result.isPremium,
        expiresAt: result.expiresAt?.toISOString() ?? null,
        verifiedFromRevenueCat: result.verifiedFromRevenueCat,
      },
    });
  } catch (_error) {
    res.status(500).json({ success: false, error: "Verification failed" });
  }
}

/**
 * GET /api/subscription/status
 * DBキャッシュからプレミアム状態を返す
 */
export async function status(req: Request, res: Response): Promise<void> {
  const userId = req.user?.userId;
  if (!userId) {
    res.status(401).json({ success: false, error: "Unauthorized" });
    return;
  }

  try {
    const isPremium = await subscriptionService.isUserPremium(userId);
    res.json({
      success: true,
      data: { isPremium },
    });
  } catch (_error) {
    res.status(500).json({ success: false, error: "Status check failed" });
  }
}
