/**
 * スマシェフ - Type Definitions
 */

// ============================================
// 食材関連の型定義
// ============================================

export type FoodCategory = string;

export interface FridgeItem {
  id: number | string; // ローカルは number、API 連携時は string
  name: string;
  image: string;
  expiry: string | null; // NULL許容（賞味期限未設定も可）
  quantity: string;
  freshness: number; // 0-100
  category?: FoodCategory;
  aiRecommended?: boolean;
}

// ============================================
// レシピ関連の型定義
// ============================================

export type RecipeFilter = "recommended" | "quick" | "healthy" | "main";

export interface Recipe {
  id: number | string;
  title: string;
  image: string;
  time: string | number;
  matchingIngredients: number;
  description?: string;
  difficulty?: "簡単" | "普通" | "難しい";
  servings?: number;
  ingredients?: RecipeIngredient[];
  steps?: RecipeStep[];
  tips?: string[];
  category?: string;
  tags?: string[];
  nutrition?: NutritionInfo;
  aiGenerated?: boolean;
  savedAt?: string;
}

export interface RecipeDetail extends Recipe {
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  tips?: string[];
}

export interface RecipeIngredient {
  id: number | string;
  name: string;
  amount: string;
  inStock: boolean;
  optional?: boolean;
}

export interface RecipeStep {
  id: number | string;
  description: string;
  time?: string | number;
  tip?: string;
}

export interface NutritionInfo {
  calories: string | number; // "約300kcal"形式（50kcal単位の概算）
  protein: number;
  carbs: number;
  fat: number;
}

// ============================================
// お買い物リスト関連の型定義
// ============================================

export type ShoppingCategory = string;

export interface ShoppingItem {
  id: number | string; // ローカルは number、API 連携時は string
  name: string;
  quantity: string;
  category: ShoppingCategory;
  checked: boolean;
  aiRecommended?: boolean;
  price?: number;
}

export interface ShoppingList {
  id: number;
  name: string;
  items: ShoppingItem[];
  createdAt: string;
  updatedAt: string;
}

// ============================================
// ユーザー関連の型定義
// ============================================

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  preferences?: UserPreferences;
}

export interface UserPreferences {
  dietaryRestrictions?: string[];
  favoriteCategories?: FoodCategory[];
  notificationEnabled?: boolean;
  theme?: "light" | "dark" | "auto";
}

// ============================================
// 通知関連の型定義
// ============================================

export interface Notification {
  id: string;
  type: "expiry" | "recipe" | "shopping" | "general";
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  actionUrl?: string;
}

// ============================================
// カメラスキャン関連の型定義
// ============================================

export interface ScanResult {
  success: boolean;
  items: ScannedItem[];
  timestamp: string;
}

export interface ScannedItem {
  name: string;
  confidence: number;
  category?: FoodCategory;
  suggestedExpiry?: string;
}
