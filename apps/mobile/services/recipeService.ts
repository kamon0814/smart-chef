/**
 * Recipe Service
 * レシピ関連のサービス
 */

import { Recipe } from "@/types";
import { logger } from "@/utils/logger";
import { getLocales } from "expo-localization";
import { getStoredLocale, type LocalePreference } from "@/hooks/useLocale";
import { apiClient } from "./apiClient";

const resolveLocale = (pref: LocalePreference): "ja" | "en" => {
  if (pref === "system") {
    const deviceLocales = getLocales();
    const lang = deviceLocales?.[0]?.languageCode ?? "ja";
    return lang === "en" ? "en" : "ja";
  }
  return pref === "en" ? "en" : "ja";
};

const getResolvedLocale = async (): Promise<"ja" | "en"> => {
  try {
    const pref = await getStoredLocale();
    return resolveLocale(pref);
  } catch {
    return "ja";
  }
};

/**
 * 冷蔵庫の食材からレシピを生成
 * @param options.reward 動画視聴で+1回使う場合は true
 */
export async function generateRecipe(
  ingredients: string[],
  preferences?: {
    difficulty?: "簡単" | "普通" | "難しい";
    time?: number;
    servings?: number;
    dietaryRestrictions?: string[];
  },
  options?: { reward?: boolean }
): Promise<Recipe> {
  const locale = await getResolvedLocale();
  return apiClient.post<Recipe>(
    "/api/recipes/generate",
    {
      ingredients,
      preferences,
      reward: options?.reward ?? false,
      locale,
    },
    {
      // 生成は30秒を超えることがあるため、タイムアウトを延長
      timeout: 120_000,
    }
  );
}

/**
 * 複数のレシピを提案
 * @param options.reward 動画視聴で+1回使う場合は true
 * @param options.category レシピのカテゴリー（朝食、昼食、夕食、お菓子、おつまみ、その他）
 * @param options.preferences レシピの好み設定（何人前など）
 */
export async function suggestRecipes(
  ingredients: string[],
  count: number = 2,
  options?: {
    reward?: boolean;
    category?: string;
    preferences?: {
      servings?: number;
    };
  }
): Promise<Recipe[]> {
  const locale = await getResolvedLocale();
  console.log(
    `[RecipeService] レシピ提案リクエスト開始 - 食材数: ${
      ingredients.length
    }, 件数: ${count}, カテゴリー: ${
      options?.category || "指定なし"
    }, 何人前: ${options?.preferences?.servings || "指定なし"}人前`
  );
  console.log(`[RecipeService] 食材: ${ingredients.join(", ")}`);

  try {
    const result = await apiClient.post<Recipe[]>(
      `/api/recipes/suggest?count=${count}`,
      {
        ingredients,
        reward: options?.reward ?? false,
        category: options?.category,
        preferences: options?.preferences,
        locale,
      },
      {
        timeout: 120000,
      }
    );

    // レスポンスが配列でない場合やundefinedの場合の処理
    if (result === null || result === undefined) {
      console.warn(
        `[RecipeService] レシピ提案レスポンスがnullまたはundefinedです`
      );
      return [];
    }

    // 配列でない場合の処理
    if (!Array.isArray(result)) {
      console.warn(
        `[RecipeService] レシピ提案レスポンスが配列ではありません:`,
        typeof result,
        result
      );
      return [];
    }

    // 空配列の場合の処理
    if (result.length === 0) {
      console.warn(`[RecipeService] レシピ提案レスポンスが空の配列です`);
      return [];
    }

    // 各要素が有効なRecipeオブジェクトかチェック
    const validRecipes = result.filter((recipe) => {
      if (!recipe || typeof recipe !== "object") {
        console.warn(`[RecipeService] 無効なレシピオブジェクトを検出:`, recipe);
        return false;
      }
      return true;
    });

    console.log(
      `[RecipeService] レシピ提案成功 - ${validRecipes.length}件取得`
    );
    return validRecipes;
  } catch (error) {
    logger.warn(`[RecipeService] レシピ提案エラー:`, error);
    throw error;
  }
}
