/**
 * Recipe Helper Functions
 * レシピ関連のヘルパー関数
 */

import { Recipe } from "@/types";

/**
 * レシピの合計時間を計算（作り方の各ステップの時間を合計）
 * @param recipe レシピ
 * @returns 合計時間（分、四捨五入）
 */
export function calculateTotalTime(recipe: Recipe): number {
  const steps = recipe.steps ?? [];

  // stepsが存在する場合は各ステップの時間を合計
  if (steps.length > 0) {
    const stepsTotal = steps.reduce(
      (sum, step) => sum + (Number(step.time) || 0),
      0
    );
    // ステップに時間が設定されている場合は合計を使用
    if (stepsTotal > 0) {
      return Math.round(stepsTotal);
    }
  }

  // ステップに時間が設定されていない場合はrecipe.timeを使用
  return Number(recipe.time) || 0;
}
