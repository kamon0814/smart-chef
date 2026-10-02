/**
 * Smart Chef API - Type Definitions
 * API 内で再利用する型。モバイル側とは型を自動共有していない。
 */

// ============================================
// ユーザー関連の型
// ============================================

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  preferences?: UserPreferences;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserPreferences {
  dietaryRestrictions?: string[];
  favoriteCategories?: string[];
  notificationEnabled?: boolean;
  theme?: "light" | "dark" | "auto";
}

// ============================================
// 認証関連の型
// ============================================

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface JWTPayload {
  userId: string;
  email: string;
  tokenUse?: "access" | "refresh";
  iat?: number;
  exp?: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

export interface ResendVerificationRequest {
  email: string;
}

// ============================================
// 冷蔵庫関連の型
// ============================================

// 冷蔵庫カテゴリはクライアントのカスタムカテゴリも許可する
export type FoodCategory = string;

export interface FridgeItem {
  id: string;
  userId: string;
  name: string;
  category: FoodCategory;
  quantity: string;
  unit?: string;
  image?: string;
  purchaseDate?: Date;
  expiryDate?: Date;
  freshness: number;
  aiRecommended: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateFridgeItemRequest {
  name: string;
  category: FoodCategory;
  quantity: string;
  unit?: string;
  image?: string;
  purchaseDate?: string;
  expiryDate: string;
  notes?: string;
}

// ============================================
// レシピ関連の型
// ============================================

export type RecipeDifficulty = "簡単" | "普通" | "難しい";

export interface Recipe {
  id: string;
  title: string;
  description?: string;
  image?: string;
  time: number;
  servings: number;
  difficulty: RecipeDifficulty;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  tips?: string[];
  nutrition?: NutritionInfo;
  category: string;
  tags: string[];
  aiGenerated: boolean;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface RecipeIngredient {
  id: string;
  name: string;
  amount: string;
  inStock?: boolean;
  optional?: boolean;
}

export interface RecipeStep {
  id: string;
  description: string;
  time?: number;
  tip?: string;
}

export interface NutritionInfo {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface CreateRecipeRequest {
  title: string;
  description?: string;
  image?: string;
  time: number;
  servings: number;
  difficulty: RecipeDifficulty;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  tips?: string[];
  nutrition?: NutritionInfo;
  category: string;
  tags: string[];
}

// ============================================
// お買い物リスト関連の型
// ============================================

// DB と API はカスタムカテゴリも受け付けるため、固定の選択肢に限定しない。
export type ShoppingCategory = string;

export interface ShoppingItem {
  id: string;
  userId: string;
  name: string;
  quantity: string;
  category: ShoppingCategory;
  checked: boolean;
  aiRecommended: boolean;
  priority: number;
  price?: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateShoppingItemRequest {
  name: string;
  quantity: string;
  category: ShoppingCategory;
  price?: number;
  notes?: string;
}

// ============================================
// AIスキャン関連の型
// ============================================

export interface ScanResult {
  success: boolean;
  items: ScannedItem[];
  timestamp: string;
}

export interface ScannedItem {
  name: string;
  quantity?: string;
  category?: string;
  freshness?: string;
  confidence?: string;
  estimatedExpiryDays?: number;
}

export interface ScanImageRequest {
  image: string; // base64 encoded
}

// ============================================
// レシート認識関連の型
// ============================================

export interface ReceiptScanResult {
  items: ReceiptItem[];
  metadata: ReceiptMetadata;
}

export interface ReceiptItem {
  name: string;
  price: number;
  quantity: number;
  category: string;
  estimatedExpiryDays: number;
}

export interface ReceiptMetadata {
  store: string;
  purchaseDate: string;
  total: number;
}

export interface ScanReceiptRequest {
  image: string; // base64 encoded
}

// ============================================
// AI生成レシピ関連の型
// ============================================

export interface GenerateRecipeRequest {
  ingredients: string[];
  locale?: "ja" | "en";
  preferences?: {
    difficulty?: RecipeDifficulty;
    time?: number;
    servings?: number;
    dietaryRestrictions?: string[];
  };
}

// ============================================
// API レスポンスの型
// ============================================

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ============================================
// エラー関連の型
// ============================================

export interface ApiError {
  code: string;
  message: string;
  details?: any;
}

export enum ErrorCode {
  UNAUTHORIZED = "UNAUTHORIZED",
  FORBIDDEN = "FORBIDDEN",
  NOT_FOUND = "NOT_FOUND",
  VALIDATION_ERROR = "VALIDATION_ERROR",
  RATE_LIMIT_EXCEEDED = "RATE_LIMIT_EXCEEDED",
  INTERNAL_ERROR = "INTERNAL_ERROR",
  DATABASE_ERROR = "DATABASE_ERROR",
  EXTERNAL_API_ERROR = "EXTERNAL_API_ERROR",
}
