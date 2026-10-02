/**
 * Expiry Helpers
 * 賞味期限・消費期限関連のユーティリティ関数
 */

import { t } from "@/i18n";

// ============================================
// Constants
// ============================================

/**
 * 期限切れまでの日数の閾値
 */
export const EXPIRY_THRESHOLDS = {
  URGENT: 3, // 3日以内は期限間近（UIの「期限間近（3日以内）」と一致）
  WARNING: 5, // 5日以内は警告
} as const;

/**
 * 期限ステータスの型
 */
export type ExpiryStatus = "expired" | "expiring_soon" | "fresh";

// ============================================
// Core Functions
// ============================================

/**
 * 賞味期限のステータスを取得
 * @param expiryDate 賞味期限（ISO 8601形式の文字列）
 * @returns ステータス (expired, expiring_soon, fresh)
 */
export function getExpiryStatus(expiryDate: string): ExpiryStatus {
  const daysUntilExpiry = getDaysUntilExpiry(expiryDate);

  if (daysUntilExpiry < 0) {
    return "expired";
  }

  if (daysUntilExpiry <= EXPIRY_THRESHOLDS.URGENT) {
    return "expiring_soon";
  }

  return "fresh";
}

/**
 * YYYY-MM-DD をローカル日付として解釈（UTC解釈によるずれを防ぐ）
 */
function parseLocalDate(dateStr: string): Date {
  const match = String(dateStr)
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, y, m, d] = match;
    return new Date(parseInt(y!, 10), parseInt(m!, 10) - 1, parseInt(d!, 10));
  }
  return new Date(dateStr);
}

/**
 * 賞味期限までの日数を計算
 * @param expiryDate 賞味期限（YYYY-MM-DD または ISO 8601形式の文字列）
 * @returns 賞味期限までの日数（マイナスは期限切れ）
 */
export function getDaysUntilExpiry(expiryDate: string): number {
  const now = new Date();
  const expiry = parseLocalDate(expiryDate);

  now.setHours(0, 0, 0, 0);
  expiry.setHours(0, 0, 0, 0);

  const diffTime = expiry.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return Number.isNaN(diffDays) ? 0 : diffDays;
}

/**
 * 賞味期限のラベルを取得
 * @param expiryDate 賞味期限（ISO 8601形式の文字列）
 * @returns ラベル文字列
 */
export function getExpiryLabel(expiryDate: string): string {
  const daysUntilExpiry = getDaysUntilExpiry(expiryDate);
  const status = getExpiryStatus(expiryDate);

  if (status === "expired") {
    const daysExpired = Math.abs(daysUntilExpiry);
    return t("fridge.daysExpired", { days: daysExpired });
  }

  if (status === "expiring_soon") {
    if (daysUntilExpiry === 0) {
      return t("fridge.todayExpiry");
    }
    if (daysUntilExpiry === 1) {
      return t("fridge.tomorrowExpiry");
    }
    return t("fridge.daysLeft", { days: daysUntilExpiry });
  }

  return t("fridge.daysLeft", { days: daysUntilExpiry });
}

/**
 * 賞味期限のバッジ表示用テキストを取得
 * @param expiryDate 賞味期限（ISO 8601形式の文字列）
 * @returns バッジテキスト
 */
export function getExpiryBadgeText(expiryDate: string): string {
  const status = getExpiryStatus(expiryDate);

  if (status === "expired") {
    return t("fridge.badgeExpired");
  }

  if (status === "expiring_soon") {
    return t("fridge.badgeExpiringSoon");
  }

  return t("fridge.badgeFresh");
}

/**
 * ステータスに応じた色を取得（Tailwind CSS用）
 * @param status 期限ステータス
 * @param variant カラーバリアント (bg, text, border)
 * @returns Tailwind CSSクラス名
 */
export function getExpiryColor(
  status: ExpiryStatus,
  variant: "bg" | "text" | "border" = "bg"
): string {
  const colorMap = {
    expired: {
      bg: "bg-red-500",
      text: "text-red-500",
      border: "border-red-500",
    },
    expiring_soon: {
      bg: "bg-yellow-500",
      text: "text-yellow-500",
      border: "border-yellow-500",
    },
    fresh: {
      bg: "bg-green-500",
      text: "text-green-500",
      border: "border-green-500",
    },
  };

  return colorMap[status][variant];
}

/**
 * ステータスに応じたアイコン名を取得（Material Community Icons用）
 * @param status 期限ステータス
 * @returns アイコン名
 */
export function getExpiryIcon(status: ExpiryStatus): string {
  const iconMap = {
    expired: "alert-circle",
    expiring_soon: "alert",
    fresh: "check-circle",
  };

  return iconMap[status];
}

// ============================================
// Date Utilities
// ============================================

/**
 * 日付を指定日数後に設定
 * @param date 基準日
 * @param days 加算する日数
 * @returns 計算後の日付
 */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * 今日から指定日数後の日付を取得（ISO 8601形式）
 * @param days 日数
 * @returns ISO 8601形式の日付文字列
 */
export function getDateAfterDays(days: number): string {
  const date = addDays(new Date(), days);
  return date.toISOString();
}

/**
 * カテゴリーに応じたデフォルト賞味期限日数を取得
 * @param category 食材カテゴリー
 * @returns デフォルトの賞味期限日数
 */
export function getDefaultExpiryDaysForCategory(category: string): number {
  const defaults: Record<string, number> = {
    野菜: 5,
    果物: 7,
    肉: 3,
    魚: 2,
    乳製品: 7,
    卵: 14,
    調味料: 180,
    "穀物・麺類": 90,
    加工食品: 30,
    冷凍食品: 180,
    飲料: 60,
    お菓子: 30,
    その他: 30,
  };

  return defaults[category] ?? 30;
}

// ============================================
// Sorting & Filtering
// ============================================

/**
 * アイテムを賞味期限でソート
 * @param items ソート対象のアイテム配列
 * @param order ソート順 ("asc": 古い順, "desc": 新しい順)
 * @returns ソート済みの配列
 */
export function sortByExpiry<T extends { expiry: string }>(
  items: T[],
  order: "asc" | "desc" = "asc"
): T[] {
  return [...items].sort((a, b) => {
    const dateA = new Date(a.expiry).getTime();
    const dateB = new Date(b.expiry).getTime();
    return order === "asc" ? dateA - dateB : dateB - dateA;
  });
}

/**
 * ステータスでアイテムをフィルタリング
 * @param items フィルタ対象のアイテム配列
 * @param status フィルタするステータス
 * @returns フィルタ済みの配列
 */
export function filterByExpiryStatus<T extends { expiry: string }>(
  items: T[],
  status: ExpiryStatus
): T[] {
  return items.filter((item) => getExpiryStatus(item.expiry) === status);
}

/**
 * アイテムをステータス別にグループ化
 * @param items グループ化対象のアイテム配列
 * @returns ステータスごとのアイテムマップ
 */
export function groupByExpiryStatus<T extends { expiry: string }>(
  items: T[]
): Record<ExpiryStatus, T[]> {
  const groups: Record<ExpiryStatus, T[]> = {
    expired: [],
    expiring_soon: [],
    fresh: [],
  };

  items.forEach((item) => {
    const status = getExpiryStatus(item.expiry);
    groups[status].push(item);
  });

  return groups;
}

// ============================================
// Summary & Statistics
// ============================================

/**
 * アイテムのサマリーを取得
 * @param items サマリー対象のアイテム配列
 * @returns ステータスごとの数
 */
export function getExpirySummary<T extends { expiry: string | null }>(
  items: T[]
): {
  expired: number;
  expiringSoon: number;
  fresh: number;
  unset: number;
  total: number;
} {
  // 賞味期限が設定されているアイテムのみグループ化
  const itemsWithExpiry = items.filter(
    (item): item is T & { expiry: string } => item.expiry !== null
  );
  const groups = groupByExpiryStatus(itemsWithExpiry);
  const unsetCount = items.filter((item) => item.expiry === null).length;

  return {
    expired: groups.expired.length,
    expiringSoon: groups.expiring_soon.length,
    fresh: groups.fresh.length,
    unset: unsetCount,
    total: items.length,
  };
}
