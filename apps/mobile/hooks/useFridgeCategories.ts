/**
 * useFridgeCategories Hook
 * 冷蔵庫の食材カテゴリー管理フック
 */

import { FoodCategory } from "@/types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

// ============================================
// Constants
// ============================================

const STORAGE_KEY = "@custom_categories";

/**
 * デフォルトカテゴリー一覧
 */
const DEFAULT_CATEGORIES: FoodCategory[] = [
  "野菜",
  "果物",
  "肉",
  "魚",
  "乳製品",
  "卵",
  "調味料",
  "穀物・麺類",
  "加工食品",
  "冷凍食品",
  "飲料",
  "お菓子",
  "その他",
];

// ============================================
// Types
// ============================================

export interface UseFridgeCategoriesReturn {
  /** デフォルトカテゴリー */
  defaultCategories: FoodCategory[];
  /** カスタムカテゴリー */
  customCategories: string[];
  /** 全カテゴリー（デフォルト + カスタム） */
  allCategories: string[];
  /** カスタムカテゴリーを追加 */
  addCategory: (category: string) => Promise<void>;
  /** カスタムカテゴリーを削除 */
  removeCategory: (category: string) => Promise<void>;
  /** カテゴリーが既に存在するかチェック */
  categoryExists: (category: string) => boolean;
  /** カテゴリーがカスタムかチェック */
  isCustomCategory: (category: string) => boolean;
  /** ローディング状態 */
  loading: boolean;
  /** カテゴリーを再読み込み */
  reload: () => Promise<void>;
}

// ============================================
// Hook
// ============================================

/**
 * 冷蔵庫の食材カテゴリー管理フック
 * デフォルトカテゴリーとカスタムカテゴリーを管理
 */
export function useFridgeCategories(): UseFridgeCategoriesReturn {
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  /**
   * カスタムカテゴリーをロード
   */
  const loadCustomCategories = useCallback(async () => {
    try {
      setLoading(true);
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) {
        const categories = JSON.parse(saved);
        setCustomCategories(categories);
      }
    } catch (error) {
      console.error("Failed to load custom categories:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * カスタムカテゴリーを保存
   */
  const saveCustomCategories = useCallback(async (categories: string[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(categories));
    } catch (error) {
      console.error("Failed to save custom categories:", error);
      throw error;
    }
  }, []);

  /**
   * 初回ロード
   */
  useEffect(() => {
    loadCustomCategories();
  }, [loadCustomCategories]);

  /**
   * 全カテゴリー（デフォルト + カスタム）
   */
  const allCategories = [...DEFAULT_CATEGORIES, ...customCategories];

  /**
   * カテゴリーが既に存在するかチェック
   */
  const categoryExists = useCallback(
    (category: string): boolean => {
      return allCategories.includes(category);
    },
    [allCategories]
  );

  /**
   * カテゴリーがカスタムかチェック
   */
  const isCustomCategory = useCallback(
    (category: string): boolean => {
      return (
        customCategories.includes(category) &&
        !DEFAULT_CATEGORIES.includes(category as FoodCategory)
      );
    },
    [customCategories]
  );

  /**
   * カスタムカテゴリーを追加
   */
  const addCategory = useCallback(
    async (category: string) => {
      const trimmedCategory = category.trim();

      // バリデーション
      if (!trimmedCategory) {
        throw new Error("カテゴリー名を入力してください");
      }

      if (trimmedCategory.length > 20) {
        throw new Error("カテゴリー名は20文字以内で入力してください");
      }

      if (categoryExists(trimmedCategory)) {
        throw new Error("そのカテゴリーは既に存在します");
      }

      // 追加
      const newCategories = [...customCategories, trimmedCategory];
      await saveCustomCategories(newCategories);
      setCustomCategories(newCategories);
    },
    [customCategories, categoryExists, saveCustomCategories]
  );

  /**
   * カスタムカテゴリーを削除
   */
  const removeCategory = useCallback(
    async (category: string) => {
      // デフォルトカテゴリーは削除できない
      if (DEFAULT_CATEGORIES.includes(category as FoodCategory)) {
        throw new Error("デフォルトカテゴリーは削除できません");
      }

      // 削除
      const newCategories = customCategories.filter((c) => c !== category);
      await saveCustomCategories(newCategories);
      setCustomCategories(newCategories);
    },
    [customCategories, saveCustomCategories]
  );

  /**
   * カテゴリーを再読み込み
   */
  const reload = useCallback(async () => {
    await loadCustomCategories();
  }, [loadCustomCategories]);

  return {
    defaultCategories: DEFAULT_CATEGORIES,
    customCategories,
    allCategories,
    addCategory,
    removeCategory,
    categoryExists,
    isCustomCategory,
    loading,
    reload,
  };
}

// ============================================
// Utility Functions
// ============================================

/**
 * カテゴリーのアイコン名を取得（Material Community Icons用）
 */
export function getCategoryIcon(category: string): string {
  const iconMap: Record<string, string> = {
    野菜: "carrot",
    果物: "food-apple",
    肉: "food-steak",
    魚: "fish",
    乳製品: "cheese",
    卵: "egg",
    調味料: "bottle-tonic",
    "穀物・麺類": "bread-slice",
    加工食品: "package-variant-closed",
    冷凍食品: "snowflake",
    飲料: "cup",
    お菓子: "candy",
    その他: "dots-horizontal",
  };

  return iconMap[category] || "food";
}

/**
 * カテゴリーのカラーを取得（Tailwind CSS用）
 */
export function getCategoryColor(category: string): string {
  const colorMap: Record<string, string> = {
    野菜: "bg-green-500",
    果物: "bg-orange-500",
    肉: "bg-red-500",
    魚: "bg-blue-500",
    乳製品: "bg-yellow-500",
    卵: "bg-amber-500",
    調味料: "bg-purple-500",
    "穀物・麺類": "bg-amber-700",
    加工食品: "bg-gray-500",
    冷凍食品: "bg-cyan-500",
    飲料: "bg-sky-500",
    お菓子: "bg-pink-500",
    その他: "bg-slate-500",
  };

  return colorMap[category] || "bg-gray-500";
}
