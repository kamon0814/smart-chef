/**
 * スマシェフ - Constants
 * アプリ全体で使用する定数
 */

// ============================================
// アプリ情報
// ============================================

export const APP_INFO = {
  name: "スマシェフ",
  version: "1.0.0",
  description: "冷蔵庫の中身からAIが最適なレシピを提案",
} as const;

// ============================================
// カラー定数
// ============================================

export const COLORS = {
  primary: "#2bee7c",
  backgroundLight: "#f6f8f7",
  backgroundDark: "#102218",
  white: "#ffffff",
  black: "#111814",
  gray: {
    50: "#f9fafb",
    100: "#f3f4f6",
    200: "#e5e7eb",
    300: "#d1d5db",
    400: "#9ca3af",
    500: "#6b7280",
    600: "#4b5563",
    700: "#374151",
    800: "#1f2937",
    900: "#111827",
  },
  red: {
    50: "#fef2f2",
    100: "#fee2e2",
    400: "#f87171",
    500: "#ef4444",
    600: "#dc2626",
  },
  yellow: {
    400: "#facc15",
    500: "#eab308",
  },
  green: {
    400: "#4ade80",
    500: "#22c55e",
  },
} as const;

// ============================================
// サイズ定数
// ============================================

export const SIZES = {
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 9999,
  },
  icon: {
    xs: 16,
    sm: 20,
    md: 24,
    lg: 32,
    xl: 40,
  },
} as const;

// ============================================
// タイムアウト定数
// ============================================

export const TIMEOUTS = {
  debounce: 300,
  apiCall: 10000,
  animationShort: 200,
  animationMedium: 300,
  animationLong: 500,
} as const;

// ============================================
// ストレージキー（参照用）
// ============================================

export const STORAGE_KEYS = {
  USER: "@smart_chef:user",
  FRIDGE_ITEMS: "@smart_chef:fridge_items",
  SHOPPING_LIST: "@smart_chef:shopping_list",
  FAVORITE_RECIPES: "@smart_chef:favorite_recipes",
  SETTINGS: "@smart_chef:settings",
} as const;

// ============================================
// エラーメッセージ
// ============================================

export const ERROR_MESSAGES = {
  NETWORK: "ネットワークエラーが発生しました",
  CAMERA_PERMISSION: "カメラ権限が必要です",
  STORAGE_PERMISSION: "ストレージ権限が必要です",
  GENERIC: "エラーが発生しました",
  NOT_FOUND: "データが見つかりません",
  INVALID_INPUT: "入力内容が正しくありません",
} as const;

// ============================================
// 成功メッセージ
// ============================================

export const SUCCESS_MESSAGES = {
  SAVED: "保存しました",
  DELETED: "削除しました",
  UPDATED: "更新しました",
  ADDED: "追加しました",
  SCAN_COMPLETE: "スキャンが完了しました",
} as const;

// ============================================
// デフォルト値
// ============================================

export const DEFAULTS = {
  avatarUrl: "https://via.placeholder.com/100",
  itemImage: "https://via.placeholder.com/200",
  recipeImage: "https://via.placeholder.com/400",
  freshnessThreshold: 30, // 30%以下で警告
  expiryWarningDays: 3, // 3日以内で警告
} as const;

// ============================================
// 保存上限（マネタイズ）
// ============================================

export const SAVED_RECIPES_LIMITS = {
  free: 30,
  premium: 500,
} as const;
