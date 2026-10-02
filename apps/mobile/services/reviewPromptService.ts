/** 利用開始からの日数とレシピ生成成功回数を記録し、条件を満たす場合だけ評価を依頼する。 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as StoreReview from "expo-store-review";
import { logger } from "@/utils/logger";

const FIRST_LAUNCH_AT_KEY = "@smart_chef:review_prompt:first_launch_at";
const RECIPE_SUCCESS_COUNT_KEY = "@smart_chef:review_prompt:recipe_success_count";
const HAS_PROMPTED_KEY = "@smart_chef:review_prompt:has_prompted";

const MIN_DAYS_AFTER_FIRST_LAUNCH = 7;
const MIN_RECIPE_GENERATION_SUCCESSES = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_ELAPSED_MS = MIN_DAYS_AFTER_FIRST_LAUNCH * DAY_MS;

async function readNumber(key: string, fallback: number): Promise<number> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function hasAlreadyPrompted(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(HAS_PROMPTED_KEY);
  return raw === "1";
}

export async function initializeReviewPromptState(): Promise<void> {
  try {
    const existing = await AsyncStorage.getItem(FIRST_LAUNCH_AT_KEY);
    if (!existing) {
      await AsyncStorage.setItem(FIRST_LAUNCH_AT_KEY, String(Date.now()));
    }
  } catch (error) {
    logger.warn("[ReviewPrompt] Failed to initialize first launch timestamp:", error);
  }
}

export async function trackRecipeGenerationSuccessAndMaybePrompt(): Promise<void> {
  try {
    await initializeReviewPromptState();

    if (await hasAlreadyPrompted()) {
      return;
    }

    const currentCount = await readNumber(RECIPE_SUCCESS_COUNT_KEY, 0);
    const nextCount = currentCount + 1;
    await AsyncStorage.setItem(RECIPE_SUCCESS_COUNT_KEY, String(nextCount));

    // 利用直後の依頼を避けるため、成功回数と経過日数の両方を満たすまで待つ。
    if (nextCount < MIN_RECIPE_GENERATION_SUCCESSES) {
      return;
    }

    const firstLaunchAt = await readNumber(FIRST_LAUNCH_AT_KEY, 0);
    if (firstLaunchAt <= 0 || Date.now() - firstLaunchAt < MIN_ELAPSED_MS) {
      return;
    }

    const hasAction = await StoreReview.hasAction();
    if (!hasAction) {
      logger.info("[ReviewPrompt] Store review action is not available on this device.");
      return;
    }

    // 依頼済みフラグを残し、次回以降の生成で繰り返し表示しない。
    await StoreReview.requestReview();
    await AsyncStorage.setItem(HAS_PROMPTED_KEY, "1");
    logger.info(
      `[ReviewPrompt] Triggered review prompt after ${nextCount} successful generations.`
    );
  } catch (error) {
    logger.warn("[ReviewPrompt] Failed to trigger review prompt:", error);
  }
}
