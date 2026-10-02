/**
 * Validation Utilities
 * フォームバリデーション関連のユーティリティ関数
 */

import { ValidationError } from "./errors";

// ============================================
// Types
// ============================================

export interface ValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

// ============================================
// Email Validation
// ============================================

/**
 * メールアドレスのバリデーション
 * @param email メールアドレス
 * @returns バリデーション結果
 */
export function validateEmail(email: string): {
  isValid: boolean;
  error?: string;
} {
  if (!email || email.trim() === "") {
    return { isValid: false, error: "メールアドレスを入力してください" };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { isValid: false, error: "有効なメールアドレスを入力してください" };
  }

  return { isValid: true };
}

// ============================================
// Password Validation
// ============================================

/**
 * パスワードのバリデーション
 * @param password パスワード
 * @param options バリデーションオプション
 * @returns バリデーション結果
 */
export function validatePassword(
  password: string,
  options: {
    minLength?: number;
    requireUppercase?: boolean;
    requireLowercase?: boolean;
    requireNumber?: boolean;
    requireSpecialChar?: boolean;
  } = {}
): {
  isValid: boolean;
  error?: string;
  strength?: "weak" | "medium" | "strong";
} {
  const {
    minLength = 8,
    requireUppercase = true,
    requireLowercase = true,
    requireNumber = true,
    requireSpecialChar = false,
  } = options;

  if (!password || password.trim() === "") {
    return { isValid: false, error: "パスワードを入力してください" };
  }

  if (password.length < minLength) {
    return {
      isValid: false,
      error: `パスワードは${minLength}文字以上である必要があります`,
    };
  }

  if (requireUppercase && !/[A-Z]/.test(password)) {
    return {
      isValid: false,
      error: "パスワードには大文字を含める必要があります",
    };
  }

  if (requireLowercase && !/[a-z]/.test(password)) {
    return {
      isValid: false,
      error: "パスワードには小文字を含める必要があります",
    };
  }

  if (requireNumber && !/[0-9]/.test(password)) {
    return {
      isValid: false,
      error: "パスワードには数字を含める必要があります",
    };
  }

  if (requireSpecialChar && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    return {
      isValid: false,
      error: "パスワードには特殊文字を含める必要があります",
    };
  }

  // パスワード強度を計算
  const strength = calculatePasswordStrength(password);

  return { isValid: true, strength };
}

/**
 * パスワード強度を計算
 * @param password パスワード
 * @returns 強度レベル
 */
export function calculatePasswordStrength(
  password: string
): "weak" | "medium" | "strong" {
  let score = 0;

  // 長さ
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;

  // 文字種
  if (/[a-z]/.test(password)) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score++;

  if (score <= 2) return "weak";
  if (score <= 4) return "medium";
  return "strong";
}

// ============================================
// Name Validation
// ============================================

/**
 * 名前のバリデーション
 * @param name 名前
 * @param options バリデーションオプション
 * @returns バリデーション結果
 */
export function validateName(
  name: string,
  options: { minLength?: number; maxLength?: number } = {}
): {
  isValid: boolean;
  error?: string;
} {
  const { minLength = 1, maxLength = 50 } = options;

  if (!name || name.trim() === "") {
    return { isValid: false, error: "名前を入力してください" };
  }

  if (name.trim().length < minLength) {
    return {
      isValid: false,
      error: `名前は${minLength}文字以上である必要があります`,
    };
  }

  if (name.trim().length > maxLength) {
    return {
      isValid: false,
      error: `名前は${maxLength}文字以下である必要があります`,
    };
  }

  return { isValid: true };
}

// ============================================
// Food Item Validation
// ============================================

/**
 * 食材名のバリデーション
 * @param name 食材名
 * @returns バリデーション結果
 */
export function validateFoodItemName(name: string): {
  isValid: boolean;
  error?: string;
} {
  if (!name || name.trim() === "") {
    return { isValid: false, error: "食材名を入力してください" };
  }

  if (name.trim().length > 50) {
    return {
      isValid: false,
      error: "食材名は50文字以内で入力してください",
    };
  }

  return { isValid: true };
}

/**
 * 数量のバリデーション
 * @param quantity 数量
 * @returns バリデーション結果
 */
export function validateQuantity(quantity: string): {
  isValid: boolean;
  error?: string;
} {
  if (!quantity || quantity.trim() === "") {
    return { isValid: false, error: "数量を入力してください" };
  }

  if (quantity.trim().length > 20) {
    return {
      isValid: false,
      error: "数量は20文字以内で入力してください",
    };
  }

  return { isValid: true };
}

/**
 * 賞味期限のバリデーション
 * @param expiryDate 賞味期限
 * @returns バリデーション結果
 */
export function validateExpiryDate(expiryDate: string): {
  isValid: boolean;
  error?: string;
} {
  if (!expiryDate) {
    return { isValid: false, error: "賞味期限を選択してください" };
  }

  const expiry = new Date(expiryDate);
  const now = new Date();

  if (isNaN(expiry.getTime())) {
    return { isValid: false, error: "有効な日付を選択してください" };
  }

  // 過去の日付を許可（既に期限切れの食材を登録する場合があるため）
  // ただし、あまりにも古い日付（1年以上前）は警告
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(now.getFullYear() - 1);

  if (expiry < oneYearAgo) {
    return {
      isValid: false,
      error: "賞味期限が古すぎます。正しい日付を選択してください",
    };
  }

  // 10年以上先の日付も警告
  const tenYearsLater = new Date();
  tenYearsLater.setFullYear(now.getFullYear() + 10);

  if (expiry > tenYearsLater) {
    return {
      isValid: false,
      error: "賞味期限が遠すぎます。正しい日付を選択してください",
    };
  }

  return { isValid: true };
}

/**
 * カテゴリーのバリデーション
 * @param category カテゴリー
 * @returns バリデーション結果
 */
export function validateCategory(category: string): {
  isValid: boolean;
  error?: string;
} {
  if (!category || category.trim() === "") {
    return { isValid: false, error: "カテゴリーを選択してください" };
  }

  return { isValid: true };
}

// ============================================
// Form Validation
// ============================================

/**
 * 食材追加フォームのバリデーション
 * @param data フォームデータ
 * @returns バリデーション結果
 */
export function validateFoodItemForm(data: {
  name: string;
  quantity: string;
  category: string;
  expiry: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  const nameResult = validateFoodItemName(data.name);
  if (!nameResult.isValid) {
    errors.name = nameResult.error!;
  }

  const quantityResult = validateQuantity(data.quantity);
  if (!quantityResult.isValid) {
    errors.quantity = quantityResult.error!;
  }

  const categoryResult = validateCategory(data.category);
  if (!categoryResult.isValid) {
    errors.category = categoryResult.error!;
  }

  const expiryResult = validateExpiryDate(data.expiry);
  if (!expiryResult.isValid) {
    errors.expiry = expiryResult.error!;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * ログインフォームのバリデーション
 * @param data フォームデータ
 * @returns バリデーション結果
 */
export function validateLoginForm(data: {
  email: string;
  password: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  const emailResult = validateEmail(data.email);
  if (!emailResult.isValid) {
    errors.email = emailResult.error!;
  }

  if (!data.password || data.password.trim() === "") {
    errors.password = "パスワードを入力してください";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * 新規登録フォームのバリデーション
 * @param data フォームデータ
 * @returns バリデーション結果
 */
export function validateRegisterForm(data: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  const nameResult = validateName(data.name);
  if (!nameResult.isValid) {
    errors.name = nameResult.error!;
  }

  const emailResult = validateEmail(data.email);
  if (!emailResult.isValid) {
    errors.email = emailResult.error!;
  }

  const passwordResult = validatePassword(data.password);
  if (!passwordResult.isValid) {
    errors.password = passwordResult.error!;
  }

  if (data.password !== data.confirmPassword) {
    errors.confirmPassword = "パスワードが一致しません";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

// ============================================
// Helper Functions
// ============================================

/**
 * バリデーションエラーを投げる
 * @param field フィールド名
 * @param message エラーメッセージ
 */
export function throwValidationError(field: string, message: string): never {
  throw new ValidationError(message, field);
}

/**
 * 複数のバリデーション結果を結合
 * @param results バリデーション結果の配列
 * @returns 結合されたバリデーション結果
 */
export function combineValidationResults(
  results: ValidationResult[]
): ValidationResult {
  const allErrors = results.reduce(
    (acc, result) => ({ ...acc, ...result.errors }),
    {}
  );

  return {
    isValid: Object.keys(allErrors).length === 0,
    errors: allErrors,
  };
}
