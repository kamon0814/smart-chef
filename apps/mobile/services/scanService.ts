/**
 * Scan Service
 * AI画像認識サービス（食材スキャン・レシートスキャン）
 */

import { apiClient } from "./apiClient";
import { logger } from "@/utils/logger";

// ============================================
// 型定義
// ============================================

export interface ScannedIngredient {
  name: string;
  quantity?: string;
  category?: string;
  freshness?: string;
  confidence?: string;
  estimatedExpiryDays?: number;
}

export interface IngredientScanResult {
  items: ScannedIngredient[];
  timestamp: string;
}

// ============================================
// 食材スキャン
// ============================================

/**
 * 食材をスキャンして認識
 * @param imageUri カメラで撮影した画像のURI
 * @param base64Data オプション：既にBase64に変換されたデータ
 * @param options.reward 動画視聴で+1回使う場合は true
 * @returns 認識された食材のリスト
 */
export async function scanIngredients(
  imageUri: string,
  base64Data?: string,
  options?: { reward?: boolean }
): Promise<IngredientScanResult> {
  try {
    const base64Image = base64Data
      ? `data:image/jpeg;base64,${base64Data}`
      : await convertImageToBase64(imageUri);

    const data = await apiClient.post<IngredientScanResult>(
      "/api/scan/ingredients",
      { image: base64Image, reward: options?.reward ?? false },
      {
        // 画像解析は 30 秒を超えることがあるため、スキャンAPIのみタイムアウトを延長
        timeout: 90_000,
      }
    );
    return data;
  } catch (error: any) {
    logger.warn("Scan Ingredients Error:", error);
    throw error;
  }
}

// ============================================
// ヘルパー関数
// ============================================

/**
 * 画像をBase64に変換
 * @param imageUri 画像のURI
 * @returns data:image/jpeg;base64,... 形式の文字列
 */
async function convertImageToBase64(imageUri: string): Promise<string> {
  try {
    // React NativeのFetch APIを使って画像を取得
    const response = await fetch(imageUri);
    const blob = await response.blob();

    // BlobをBase64に変換
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        resolve(base64String);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    logger.warn("Image Conversion Error:", error);
    throw new Error("画像の変換に失敗しました");
  }
}

/**
 * 賞味期限を計算
 * @param purchaseDate 購入日（YYYY-MM-DD）
 * @param expiryDays 賞味期限日数
 * @returns 賞味期限（Date）
 */
export function calculateExpiryDate(
  purchaseDate: string,
  expiryDays: number
): Date {
  const date = new Date(purchaseDate);
  date.setDate(date.getDate() + expiryDays);
  return date;
}

/**
 * カテゴリーのデフォルト賞味期限を取得
 * @param category カテゴリー
 * @returns デフォルトの賞味期限日数
 */
export function getDefaultExpiryDays(category: string): number {
  const defaults: { [key: string]: number } = {
    野菜: 5,
    果物: 7,
    肉類: 3,
    魚類: 2,
    乳製品: 7,
    卵: 14,
    加工食品: 30,
    飲料: 60,
    調味料: 180,
    その他: 30,
  };

  return defaults[category] || 30;
}
