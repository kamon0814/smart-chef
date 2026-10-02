/**
 * 広告リワードサービス
 * 動画視聴で獲得した +1 回の利用権を管理
 * 広告は1日2回まで（スキャン・レシピそれぞれ）
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY_SCAN = "@smart_chef:pending_scan_reward";
const STORAGE_KEY_RECIPE = "@smart_chef:pending_recipe_reward";
const STORAGE_KEY_SCAN_ADS_DAILY = "@smart_chef:scan_ads_daily";
const STORAGE_KEY_RECIPE_ADS_DAILY = "@smart_chef:recipe_ads_daily";

/** 広告で獲得できる1日あたりの上限 */
export const AD_DAILY_LIMIT = 2;

function parseDailyCounter(raw: string | null): { date?: string; count?: number } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return parsed as { date?: string; count?: number };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * JST（日本標準時）の今日の日付キーを取得
 * バックエンドと統一するため、JST基準でリセット
 * リセット時刻: JST 午前0時00分
 */
function getTodayKey(): string {
  const now = new Date();
  // JST（UTC+9）に変換: UTC時刻に9時間を足す
  const jstTime = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  // JST時刻の日付部分を取得（YYYY-MM-DD形式）
  return jstTime.toISOString().slice(0, 10);
}

/**
 * スキャン用のリワードがあるか
 */
export async function hasPendingScanReward(): Promise<boolean> {
  try {
    const v = await AsyncStorage.getItem(STORAGE_KEY_SCAN);
    return (parseInt(v ?? "0", 10) ?? 0) > 0;
  } catch {
    return false;
  }
}

/**
 * レシピ用のリワードがあるか
 */
export async function hasPendingRecipeReward(): Promise<boolean> {
  try {
    const v = await AsyncStorage.getItem(STORAGE_KEY_RECIPE);
    return (parseInt(v ?? "0", 10) ?? 0) > 0;
  } catch {
    return false;
  }
}

/**
 * スキャン用：本日の広告視聴残り回数
 */
export async function getRemainingAdWatchesForScan(): Promise<{
  remaining: number;
  limit: number;
}> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_SCAN_ADS_DAILY);
    const today = getTodayKey();
    const parsed = parseDailyCounter(raw);

    // 日付が変わった場合は古いデータをクリア
    if (parsed && parsed.date !== today) {
      await AsyncStorage.setItem(
        STORAGE_KEY_SCAN_ADS_DAILY,
        JSON.stringify({ date: today, count: 0 })
      );
      return { remaining: AD_DAILY_LIMIT, limit: AD_DAILY_LIMIT };
    }

    const count = parsed && parsed.date === today ? parsed.count ?? 0 : 0;
    const remaining = Math.max(0, AD_DAILY_LIMIT - count);
    return { remaining, limit: AD_DAILY_LIMIT };
  } catch {
    return { remaining: AD_DAILY_LIMIT, limit: AD_DAILY_LIMIT };
  }
}

/**
 * レシピ用：本日の広告視聴残り回数
 */
export async function getRemainingAdWatchesForRecipe(): Promise<{
  remaining: number;
  limit: number;
}> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY_RECIPE_ADS_DAILY);
    const today = getTodayKey();
    const parsed = parseDailyCounter(raw);

    // 日付が変わった場合は古いデータをクリア
    if (parsed && parsed.date !== today) {
      await AsyncStorage.setItem(
        STORAGE_KEY_RECIPE_ADS_DAILY,
        JSON.stringify({ date: today, count: 0 })
      );
      return { remaining: AD_DAILY_LIMIT, limit: AD_DAILY_LIMIT };
    }

    const count = parsed && parsed.date === today ? parsed.count ?? 0 : 0;
    const remaining = Math.max(0, AD_DAILY_LIMIT - count);
    return { remaining, limit: AD_DAILY_LIMIT };
  } catch {
    return { remaining: AD_DAILY_LIMIT, limit: AD_DAILY_LIMIT };
  }
}

/**
 * スキャン用リワードを1つ追加（動画視聴完了時に呼ぶ）
 * 1日2回まで。上限に達している場合は追加しない
 */
export async function addPendingScanReward(options?: {
  ignoreDailyLimit?: boolean;
}): Promise<boolean> {
  try {
    const today = getTodayKey();
    const raw = await AsyncStorage.getItem(STORAGE_KEY_SCAN_ADS_DAILY);
    const parsed = parseDailyCounter(raw);

    // 日付が変わった場合は古いデータをクリアして0から開始
    let count = 0;
    if (parsed && parsed.date === today) {
      count = parsed.count ?? 0;
    } else if (parsed && parsed.date !== today) {
      // 日付が変わった場合は古いデータをクリア
      await AsyncStorage.setItem(
        STORAGE_KEY_SCAN_ADS_DAILY,
        JSON.stringify({ date: today, count: 0 })
      );
    }

    if (count >= AD_DAILY_LIMIT && !options?.ignoreDailyLimit) return false;
    const nextCount =
      count >= AD_DAILY_LIMIT ? AD_DAILY_LIMIT : Math.min(AD_DAILY_LIMIT, count + 1);
    await AsyncStorage.setItem(
      STORAGE_KEY_SCAN_ADS_DAILY,
      JSON.stringify({ date: today, count: nextCount })
    );
    const v = await AsyncStorage.getItem(STORAGE_KEY_SCAN);
    const n = (parseInt(v ?? "0", 10) ?? 0) + 1;
    await AsyncStorage.setItem(STORAGE_KEY_SCAN, String(n));
    return true;
  } catch (e) {
    console.error("addPendingScanReward error:", e);
    return false;
  }
}

/**
 * レシピ用リワードを1つ追加（動画視聴完了時に呼ぶ）
 * 1日2回まで。上限に達している場合は追加しない
 */
export async function addPendingRecipeReward(options?: {
  ignoreDailyLimit?: boolean;
}): Promise<boolean> {
  try {
    const today = getTodayKey();
    const raw = await AsyncStorage.getItem(STORAGE_KEY_RECIPE_ADS_DAILY);
    const parsed = parseDailyCounter(raw);

    // 日付が変わった場合は古いデータをクリアして0から開始
    let count = 0;
    if (parsed && parsed.date === today) {
      count = parsed.count ?? 0;
    } else if (parsed && parsed.date !== today) {
      // 日付が変わった場合は古いデータをクリア
      await AsyncStorage.setItem(
        STORAGE_KEY_RECIPE_ADS_DAILY,
        JSON.stringify({ date: today, count: 0 })
      );
    }

    if (count >= AD_DAILY_LIMIT && !options?.ignoreDailyLimit) return false;
    const nextCount =
      count >= AD_DAILY_LIMIT ? AD_DAILY_LIMIT : Math.min(AD_DAILY_LIMIT, count + 1);
    await AsyncStorage.setItem(
      STORAGE_KEY_RECIPE_ADS_DAILY,
      JSON.stringify({ date: today, count: nextCount })
    );
    const v = await AsyncStorage.getItem(STORAGE_KEY_RECIPE);
    const n = (parseInt(v ?? "0", 10) ?? 0) + 1;
    await AsyncStorage.setItem(STORAGE_KEY_RECIPE, String(n));
    return true;
  } catch (e) {
    console.error("addPendingRecipeReward error:", e);
    return false;
  }
}

/**
 * スキャン用リワードを1つ消費して使う権利があるか
 * 使用する場合は true を返し、内部で1減らす
 */
export async function consumePendingScanReward(): Promise<boolean> {
  try {
    const v = await AsyncStorage.getItem(STORAGE_KEY_SCAN);
    const n = parseInt(v ?? "0", 10) ?? 0;
    if (n <= 0) return false;
    await AsyncStorage.setItem(STORAGE_KEY_SCAN, String(n - 1));
    return true;
  } catch {
    return false;
  }
}

/**
 * スキャン用リワードを1つ戻す（エラー時に呼ぶ）
 * エラーが発生してスキャンに失敗した場合、消費した回数を戻す
 * エラー時の復元なので、上限チェックは行わない
 */
export async function restorePendingScanReward(): Promise<boolean> {
  try {
    const v = await AsyncStorage.getItem(STORAGE_KEY_SCAN);
    const n = parseInt(v ?? "0", 10) ?? 0;
    // エラー時の復元なので、上限に関係なく戻す
    await AsyncStorage.setItem(STORAGE_KEY_SCAN, String(n + 1));
    return true;
  } catch (e) {
    console.error("restorePendingScanReward error:", e);
    return false;
  }
}

/**
 * レシピ用リワードを1つ消費して使う権利があるか
 */
export async function consumePendingRecipeReward(): Promise<boolean> {
  try {
    const v = await AsyncStorage.getItem(STORAGE_KEY_RECIPE);
    const n = parseInt(v ?? "0", 10) ?? 0;
    if (n <= 0) return false;
    await AsyncStorage.setItem(STORAGE_KEY_RECIPE, String(n - 1));
    return true;
  } catch {
    return false;
  }
}

/**
 * レシピ用リワードを1つ戻す（エラー時に呼ぶ）
 * エラーが発生してレシピ生成に失敗した場合、消費した回数を戻す
 * エラー時の復元なので、上限チェックは行わない
 */
export async function restorePendingRecipeReward(): Promise<boolean> {
  try {
    const v = await AsyncStorage.getItem(STORAGE_KEY_RECIPE);
    const n = parseInt(v ?? "0", 10) ?? 0;
    // エラー時の復元なので、上限に関係なく戻す
    await AsyncStorage.setItem(STORAGE_KEY_RECIPE, String(n + 1));
    return true;
  } catch (e) {
    console.error("restorePendingRecipeReward error:", e);
    return false;
  }
}
