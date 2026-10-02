/**
 * Scan Controller
 * AI画像認識（食材スキャン）のコントローラー
 */

import { Request, Response } from "express";
import { z } from "zod";
import * as openaiService from "../services/openaiService.js";
import * as usageService from "../services/usageService.js";
import { BadRequestError } from "../utils/errors.js";

/**
 * 食材スキャンのバリデーションスキーマ
 */
export const scanIngredientsSchema = z.object({
  image: z.string().min(100, "画像データが必要です（Base64形式）").max(14_000_000, "画像が大きすぎます"),
  reward: z.boolean().optional(),
});

/**
 * POST /api/scan/ingredients
 * 食材をスキャンして認識（無料3回/日＋広告で+1を2回/日、毎日リセット）
 * 開発用アカウント（DEV_UNLIMITED_EMAILS）は認証時に usageIsPaid 相当で無制限
 */
export async function scanIngredients(req: Request, res: Response) {
  try {
    const { image, reward } = req.body;
    const identifier = req.usageIdentifier ?? "guest:unknown";
    const isPaid = req.usageIsPaid ?? false;

    if (!image.startsWith("data:image/")) {
      throw new BadRequestError(
        "画像はdata:image/形式のBase64エンコードである必要があります"
      );
    }

    const base64Data = image.split(",")[1];
    if (!base64Data) {
      throw new BadRequestError("Base64データが不正です");
    }

    const { data: result, usage } = await usageService.withUsageReservation(
      identifier,
      "scan",
      { reward: !!reward, isPaid },
      async () => {
        const scanned = await openaiService.scanFoodImage(base64Data);
        if (!scanned.items?.length) {
          throw new BadRequestError("食材が認識できませんでした。もう一度撮影してください。");
        }
        return scanned;
      }
    );

    res.json({
      success: true,
      data: result,
      message: `${result.items.length}個の食材を認識しました`,
      usage: {
        remaining: usage.remaining,
        scanBase: usage.scanBase,
        scanReward: usage.scanReward,
        adUnlockRemaining: usage.adUnlockRemaining,
        adUnlockLimit: usage.adUnlockLimit,
      },
    });
  } catch (error: any) {
    console.error("Scan Ingredients Error:", error);
    throw error;
  }
}
