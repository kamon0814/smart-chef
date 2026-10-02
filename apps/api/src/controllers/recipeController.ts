/**
 * Recipe Controller
 * レシピ関連のコントローラー
 */

import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import * as openaiService from "../services/openaiService.js";
import * as savedRecipeService from "../services/savedRecipeService.js";
import * as usageService from "../services/usageService.js";
import { ValidationError } from "../utils/errors.js";
import { requireParamString, requireUserId } from "../utils/request.js";

/**
 * レシピ生成リクエストのスキーマ
 */
const generateRecipeSchema = z.object({
  ingredients: z.array(z.string().trim().min(1).max(80)).min(1, "少なくとも1つの食材が必要です").max(30),
  locale: z.enum(["ja", "en"]).optional(),
  preferences: z
    .object({
      time: z.number().int().min(1).max(600).optional(),
      servings: z.number().int().min(1).max(20).optional(),
      dietaryRestrictions: z.array(z.string().max(80)).max(10).optional(),
    })
    .optional(),
  reward: z.boolean().optional(),
  category: z.string().max(80).optional(),
});

/**
 * レシピを生成（無料3回/日＋広告で+1を2回/日）
 */
export async function generateRecipe(
  req: Request,
  res: Response,
  next: any
): Promise<void> {
  try {
    const validated = generateRecipeSchema.parse(req.body);
    const identifier = req.usageIdentifier ?? "guest:unknown";
    const isPaid = req.usageIsPaid ?? false;
    const reward = !!validated.reward;

    const { data: recipe, usage } = await usageService.withUsageReservation(
      identifier,
      "recipe",
      { reward, isPaid },
      () => openaiService.generateRecipe({
        ingredients: validated.ingredients,
        preferences: validated.preferences,
        locale: validated.locale,
      })
    );

    res.json({
      success: true,
      data: recipe,
      usage: {
        remaining: usage.remaining,
        recipeBase: usage.recipeBase,
        recipeReward: usage.recipeReward,
        adUnlockRemaining: usage.adUnlockRemaining,
        adUnlockLimit: usage.adUnlockLimit,
      },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      next(new ValidationError(error.issues[0]?.message ?? "入力が不正です"));
    } else {
      next(error);
    }
  }
}

/**
 * 複数のレシピを提案（無料3回/日＋広告で+1を2回/日）
 */
export async function suggestRecipes(
  req: Request,
  res: Response,
  next: any
): Promise<void> {
  const startTime = Date.now();
  try {
    console.log(
      `[RecipeController] レシピ提案開始 - ${new Date().toISOString()}`
    );

    const validated = generateRecipeSchema.parse(req.body);
    const count = req.query.count === undefined
      ? 2
      : z.coerce.number().int().min(1).max(5).parse(req.query.count);
    const identifier = req.usageIdentifier ?? "guest:unknown";
    const isPaid = req.usageIsPaid ?? false;
    const reward = !!validated.reward;

    console.log(
      `[RecipeController] 食材数: ${
        validated.ingredients.length
      }, リクエスト件数: ${count}, カテゴリー: ${
        validated.category || "指定なし"
      }, 調理時間: ${validated.preferences?.time || "指定なし"}分`
    );

    const { data: recipes, usage } = await usageService.withUsageReservation(
      identifier,
      "recipe",
      { reward, isPaid },
      () => openaiService.suggestRecipes(
        validated.ingredients,
        count,
        validated.category || undefined,
        validated.preferences,
        validated.locale
      )
    );

    const elapsedTime = Date.now() - startTime;
    console.log(
      `[RecipeController] レシピ提案完了 - 処理時間: ${elapsedTime}ms (${(
        elapsedTime / 1000
      ).toFixed(1)}秒)`
    );

    res.json({
      success: true,
      data: recipes,
      usage: {
        remaining: usage.remaining,
        recipeBase: usage.recipeBase,
        recipeReward: usage.recipeReward,
        adUnlockRemaining: usage.adUnlockRemaining,
        adUnlockLimit: usage.adUnlockLimit,
      },
    });
  } catch (error: any) {
    const elapsedTime = Date.now() - startTime;
    console.error(
      `[RecipeController] レシピ提案エラー - 処理時間: ${elapsedTime}ms (${(
        elapsedTime / 1000
      ).toFixed(1)}秒)`,
      error
    );

    if (error instanceof z.ZodError) {
      next(new ValidationError(error.issues[0]?.message ?? "入力が不正です"));
    } else {
      next(error);
    }
  }
}

/**
 * 保存レシピ一覧を取得
 */
export async function getSavedRecipes(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const recipes = await savedRecipeService.getSavedRecipes(userId, {
      authToken: req.authToken,
      authProvider: req.authProvider,
    });
    res.json({ success: true, data: recipes });
  } catch (error) {
    next(error);
  }
}

/**
 * レシピを保存
 */
export async function saveRecipe(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const isPaid = req.usageIsPaid ?? false;
    const recipe = await savedRecipeService.saveRecipe(
      userId,
      req.body,
      {
        isPaid,
      },
      {
        authToken: req.authToken,
        authProvider: req.authProvider,
      }
    );
    res.status(201).json({ success: true, data: recipe });
  } catch (error) {
    next(error);
  }
}

/**
 * 保存レシピを解除
 */
export async function unsaveRecipe(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const id = requireParamString(req, "id");
    const deleted = await savedRecipeService.unsaveRecipe(userId, id, {
      authToken: req.authToken,
      authProvider: req.authProvider,
    });
    if (!deleted) {
      res.status(404).json({ success: false, error: "保存レシピが見つかりません" });
      return;
    }
    res.json({ success: true, message: "保存を解除しました" });
  } catch (error) {
    next(error);
  }
}
