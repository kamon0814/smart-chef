/**
 * Subscription API
 * バックエンドにRevenueCatサーバーサイド検証を依頼する
 */

import { apiClient } from "./apiClient";

interface VerifyResponse {
  isPremium: boolean;
  expiresAt: string | null;
  verifiedFromRevenueCat: boolean;
}

/**
 * 購入/復元後にバックエンドでRevenueCat APIを検証してDB同期する
 */
export async function verifySubscription(): Promise<VerifyResponse> {
  return apiClient.post<VerifyResponse>("/api/subscription/verify");
}
