/**
 * Custom Error Classes
 * アプリケーション全体で使用するカスタムエラークラス
 */

// ============================================
// Base Error
// ============================================

/**
 * アプリケーション基底エラー
 */
export class AppError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
    this.name = "AppError";
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

// ============================================
// API Errors
// ============================================

/**
 * APIエラー
 */
export class ApiError extends AppError {
  constructor(
    public statusCode: number,
    message: string,
    public details?: any
  ) {
    super(message, "API_ERROR");
    this.name = "ApiError";
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

/**
 * ネットワークエラー
 */
export class NetworkError extends AppError {
  constructor(message: string = "ネットワークエラーが発生しました") {
    super(message, "NETWORK_ERROR");
    this.name = "NetworkError";
    Object.setPrototypeOf(this, NetworkError.prototype);
  }
}

/**
 * タイムアウトエラー
 */
export class TimeoutError extends AppError {
  constructor(message: string = "リクエストがタイムアウトしました") {
    super(message, "TIMEOUT_ERROR");
    this.name = "TimeoutError";
    Object.setPrototypeOf(this, TimeoutError.prototype);
  }
}

// ============================================
// Authentication Errors
// ============================================

/**
 * 認証エラー
 */
export class AuthError extends AppError {
  constructor(message: string = "認証に失敗しました") {
    super(message, "AUTH_ERROR");
    this.name = "AuthError";
    Object.setPrototypeOf(this, AuthError.prototype);
  }
}

/**
 * 認証情報が見つからないエラー
 */
export class UnauthorizedError extends AuthError {
  constructor(message: string = "ログインが必要です") {
    super(message);
    this.code = "UNAUTHORIZED";
    this.name = "UnauthorizedError";
    Object.setPrototypeOf(this, UnauthorizedError.prototype);
  }
}

/**
 * トークン期限切れエラー
 */
export class TokenExpiredError extends AuthError {
  constructor(message: string = "セッションの有効期限が切れました") {
    super(message);
    this.code = "TOKEN_EXPIRED";
    this.name = "TokenExpiredError";
    Object.setPrototypeOf(this, TokenExpiredError.prototype);
  }
}

/**
 * レート制限エラー
 */
export class RateLimitError extends AppError {
  constructor(
    message: string = "リクエスト回数が上限に達しました。しばらく待ってから再試行してください。",
    public retryAfter?: number
  ) {
    super(message, "RATE_LIMIT_ERROR");
    this.name = "RateLimitError";
    Object.setPrototypeOf(this, RateLimitError.prototype);
  }
}

// ============================================
// Validation Errors
// ============================================

/**
 * バリデーションエラー
 */
export class ValidationError extends AppError {
  constructor(
    message: string,
    public field?: string,
    public errors?: Record<string, string>
  ) {
    super(message, "VALIDATION_ERROR");
    this.name = "ValidationError";
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

// ============================================
// Storage Errors
// ============================================

/**
 * ストレージエラー
 */
export class StorageError extends AppError {
  constructor(message: string = "データの保存に失敗しました") {
    super(message, "STORAGE_ERROR");
    this.name = "StorageError";
    Object.setPrototypeOf(this, StorageError.prototype);
  }
}

// ============================================
// Not Found Errors
// ============================================

/**
 * リソースが見つからないエラー
 */
export class NotFoundError extends AppError {
  constructor(
    message: string = "リソースが見つかりません",
    public resourceType?: string,
    public resourceId?: string | number
  ) {
    super(message, "NOT_FOUND");
    this.name = "NotFoundError";
    Object.setPrototypeOf(this, NotFoundError.prototype);
  }
}

// ============================================
// Error Utilities
// ============================================

/**
 * エラーメッセージを取得
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof AppError) {
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  return "予期しないエラーが発生しました";
}

/**
 * エラーをユーザーフレンドリーなメッセージに変換
 */
export function getFriendlyErrorMessage(error: unknown): string {
  if (error instanceof NetworkError) {
    return "インターネット接続を確認してください";
  }

  if (error instanceof TimeoutError) {
    return "接続がタイムアウトしました。もう一度お試しください";
  }

  if (error instanceof UnauthorizedError) {
    return "ログインしてください";
  }

  if (error instanceof TokenExpiredError) {
    return "セッションの有効期限が切れました。再度ログインしてください";
  }

  if (error instanceof ValidationError) {
    return error.message;
  }

  if (error instanceof NotFoundError) {
    return "お探しの項目が見つかりませんでした";
  }

  if (error instanceof RateLimitError) {
    if (error.retryAfter) {
      const minutes = Math.ceil(error.retryAfter / 60);
      return `リクエスト回数が上限に達しました。${minutes}分後に再度お試しください。`;
    }
    return error.message;
  }

  if (error instanceof ApiError) {
    if (error.statusCode === 400) {
      return "入力内容を確認してください";
    }
    if (error.statusCode === 403) {
      return "この操作を実行する権限がありません";
    }
    if (error.statusCode === 404) {
      return "お探しの項目が見つかりませんでした";
    }
    if (error.statusCode === 429) {
      // エラーメッセージに「レート制限」や「リクエスト回数」が含まれている場合はそのまま使用
      if (
        error.message.includes("レート制限") ||
        error.message.includes("リクエスト回数") ||
        error.message.includes("上限")
      ) {
        return error.message;
      }
      // デフォルトメッセージ（スキャン/レシピ生成の制限用）
      return "本日の利用回数の上限に達しました。動画を見ると1回使えます。";
    }
    if (error.statusCode === 500) {
      return "サーバーエラーが発生しました。しばらく時間をおいて再度お試しください";
    }
    return error.message;
  }

  return getErrorMessage(error);
}

/**
 * エラーがリトライ可能かチェック
 */
export function isRetryableError(error: unknown): boolean {
  // レート制限エラーはリトライ不可（時間を置く必要がある）
  if (error instanceof RateLimitError) {
    return false;
  }

  if (error instanceof NetworkError || error instanceof TimeoutError) {
    return true;
  }

  if (error instanceof ApiError) {
    // 429（レート制限）はリトライ不可
    if (error.statusCode === 429) {
      return false;
    }
    // 5xx系エラーはリトライ可能
    return error.statusCode >= 500 && error.statusCode < 600;
  }

  return false;
}
