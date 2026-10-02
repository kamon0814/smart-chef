/**
 * 利用回数 API（マネタイズ制限の残り回数取得）
 */

import { apiClient } from "./apiClient";

export interface UsageItem {
  remaining: number;
  base: number;
  reward: number;
  limit: number;
  /** 広告で+1回できる残り回数（例: 2→1→0） */
  adUnlockRemaining?: number;
  /** 広告で+1回できる上限（例: 2回/日） */
  adUnlockLimit?: number;
}

export interface UsageResponse {
  scan: UsageItem;
  recipe: UsageItem;
}

export interface UsageRequestOptions {
  timeout?: number;
  retries?: number;
}

/**
 * 今日のスキャン・レシピの残り回数を取得
 * remaining === -1 は有料で無制限
 */
export async function getUsage(
  options: UsageRequestOptions = {}
): Promise<UsageResponse> {
  const data = await apiClient.get<UsageResponse>("/api/usage", {
    timeout: 8000,
    retries: 0,
    ...options,
  });
  return data;
}
