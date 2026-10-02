/**
 * スマシェフ - Helper Utilities
 * 汎用ヘルパー関数
 */

/**
 * 日付を相対的な表示に変換
 * @param date 日付文字列またはDateオブジェクト
 * @returns 相対的な日付表示（例: "今日まで", "残り3日"）
 */
export function getRelativeDate(date: Date | string): string {
  const targetDate = typeof date === "string" ? new Date(date) : date;
  const today = new Date();
  const diffTime = targetDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return "期限切れ";
  } else if (diffDays === 0) {
    return "今日まで";
  } else if (diffDays === 1) {
    return "残り1日";
  } else {
    return `残り ${diffDays}日`;
  }
}

/**
 * 鮮度パーセンテージを計算
 * @param expiryDate 賞味期限
 * @param purchaseDate 購入日（オプション）
 * @returns 鮮度パーセンテージ（0-100）
 */
export function calculateFreshness(
  expiryDate: Date | string,
  purchaseDate?: Date | string
): number {
  const expiry =
    typeof expiryDate === "string" ? new Date(expiryDate) : expiryDate;
  const today = new Date();
  const purchase = purchaseDate
    ? typeof purchaseDate === "string"
      ? new Date(purchaseDate)
      : purchaseDate
    : new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000); // デフォルト7日前

  const totalTime = expiry.getTime() - purchase.getTime();
  const remainingTime = expiry.getTime() - today.getTime();
  const freshness = Math.max(
    0,
    Math.min(100, (remainingTime / totalTime) * 100)
  );

  return Math.round(freshness);
}

/**
 * カテゴリ名からアイコン名を取得
 */
export function getCategoryIcon(
  category: string
): keyof typeof import("@expo/vector-icons").MaterialCommunityIcons.glyphMap {
  const iconMap: Record<
    string,
    keyof typeof import("@expo/vector-icons").MaterialCommunityIcons.glyphMap
  > = {
    野菜: "carrot",
    "肉・魚": "food-steak",
    乳製品: "cheese",
    調味料: "shaker",
    その他: "food",
    日用品: "shopping",
  };

  return iconMap[category] || "food";
}

/**
 * 配列をシャッフル
 */
export function shuffle<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * 配列をグループ化
 */
export function groupBy<T>(array: T[], key: keyof T): Record<string, T[]> {
  return array.reduce((result, item) => {
    const groupKey = String(item[key]);
    if (!result[groupKey]) {
      result[groupKey] = [];
    }
    result[groupKey].push(item);
    return result;
  }, {} as Record<string, T[]>);
}

/**
 * デバウンス関数
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null;
      func(...args);
    };

    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(later, wait);
  };
}

/**
 * 数値をフォーマット
 */
export function formatNumber(num: number, locale: string = "ja-JP"): string {
  return new Intl.NumberFormat(locale).format(num);
}

/**
 * 価格をフォーマット
 */
export function formatPrice(price: number, currency: string = "JPY"): string {
  return new Intl.NumberFormat("ja-JP", {
    style: "currency",
    currency,
  }).format(price);
}

/**
 * 栄養情報をフォーマット
 */
export function formatNutrition(value: number, unit: string = "g"): string {
  return `${value}${unit}`;
}

/**
 * 時間をフォーマット（分 → 時間・分）
 */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}分`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}時間${mins}分` : `${hours}時間`;
}

/**
 * パーセンテージを計算
 */
export function calculatePercentage(value: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((value / total) * 100);
}

/**
 * 配列が空かどうかチェック
 */
export function isEmpty<T>(array: T[] | null | undefined): boolean {
  return !array || array.length === 0;
}

/**
 * 文字列を切り詰める
 */
export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length) + "...";
}
