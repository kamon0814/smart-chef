/**
 * API Client
 * 共通APIクライアント - 認証、エラーハンドリング、リトライロジックを提供
 */

import {
  ApiError,
  NetworkError,
  RateLimitError,
  TimeoutError,
  UnauthorizedError,
} from "@/utils/errors";
import {
  getTokens as getAuthTokens,
  removeTokens as removeAuthTokens,
} from "./authService";
import * as secureStorage from "./secureStorage";
import { logger } from "@/utils/logger";
import { API_URL } from "./apiConfig";

// ============================================
// Constants
// ============================================
const DEV_MODE = process.env.EXPO_PUBLIC_DEV_MODE === "true";
const STORAGE_KEY = "@smart_chef:auth_tokens";
const DEFAULT_TIMEOUT = 30000; // 30秒
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1秒
const NETWORK_LOG_THROTTLE_MS = 15000; // 同じ失敗ログを15秒抑制
const NETWORK_COOLDOWN_MS = 3000; // 連続失敗時の短期サーキットブレーカ

// デバッグ用にAPI URLをログ出力（開発環境のみ）
logger.debug(`[API] 初期化完了 - API URL: ${API_URL}, DEV_MODE: ${DEV_MODE}`);

// ============================================
// Types
// ============================================

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

interface RequestConfig extends RequestInit {
  timeout?: number;
  skipAuth?: boolean;
  retries?: number;
  retryNonIdempotent?: boolean;
}

interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

const networkLogTimestamps = new Map<string, number>();
let networkCooldownUntil = 0;

function normalizeHeaders(headers?: HeadersInit): Record<string, string> {
  if (!headers) return {};
  if (headers instanceof Headers) {
    const result: Record<string, string> = {};
    headers.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }
  if (Array.isArray(headers)) {
    return Object.fromEntries(headers);
  }
  return headers as Record<string, string>;
}

function normalizeNetworkLogKey(url: string, kind: string): string {
  try {
    const parsed = new URL(url);
    return `${kind}:${parsed.origin}${parsed.pathname}`;
  } catch {
    return `${kind}:${url}`;
  }
}

function shouldLogNetworkIssue(url: string, kind: string): boolean {
  const key = normalizeNetworkLogKey(url, kind);
  const now = Date.now();
  const last = networkLogTimestamps.get(key);
  if (last && now - last < NETWORK_LOG_THROTTLE_MS) {
    return false;
  }
  networkLogTimestamps.set(key, now);
  return true;
}

// ============================================
// Token Management
// ============================================

/**
 * トークンを取得
 */
async function getTokens(): Promise<AuthTokens | null> {
  try {
    const data = await secureStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    logger.error("Failed to get tokens:", error);
    return null;
  }
}

/**
 * トークンを保存
 */
async function saveTokens(tokens: AuthTokens): Promise<void> {
  await secureStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
}

/**
 * トークンを削除
 */
async function removeTokens(): Promise<void> {
  await secureStorage.removeItem(STORAGE_KEY);
}

// ============================================
// Helper Functions
// ============================================

/**
 * タイムアウト付きfetch
 */
async function fetchWithTimeout(
  url: string,
  options: RequestConfig = {}
): Promise<Response> {
  const { timeout = DEFAULT_TIMEOUT, ...fetchOptions } = options;

  if (Date.now() < networkCooldownUntil) {
    throw new NetworkError();
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
    });
    networkCooldownUntil = 0;
    clearTimeout(timeoutId);
    return response;
  } catch (error: any) {
    clearTimeout(timeoutId);

    if (error.name === "AbortError") {
      networkCooldownUntil = Date.now() + NETWORK_COOLDOWN_MS;
      if (shouldLogNetworkIssue(url, "timeout")) {
        logger.warn(`[API] タイムアウト: ${url}`);
      }
      throw new TimeoutError();
    }

    if (
      typeof error?.message === "string" &&
      /network request failed/i.test(error.message)
    ) {
      networkCooldownUntil = Date.now() + NETWORK_COOLDOWN_MS;
      if (shouldLogNetworkIssue(url, "network")) {
        logger.warn(`[API] ネットワークエラー: ${url}`);
        logger.warn(`[API] 使用中のAPI URL: ${API_URL}`);
      }
      throw new NetworkError();
    }

    logger.error(`[API] 予期しないエラー: ${url}`, error);
    throw error;
  }
}

/**
 * 指数バックオフでリトライ
 */
async function fetchWithRetry(
  url: string,
  options: RequestConfig = {},
  attempt: number = 0
): Promise<Response> {
  try {
    return await fetchWithTimeout(url, options);
  } catch (error) {
    const method = (options.method ?? "GET").toUpperCase();
    // 書き込みを自動再試行すると、応答だけ失われた場合に二重登録され得る。
    const isSafeMethod = method === "GET" || method === "HEAD";
    const allowRetry = isSafeMethod || options.retryNonIdempotent === true;
    const maxRetries = allowRetry ? (options.retries ?? MAX_RETRIES) : 0;

    // リトライ可能なエラーかチェック
    const shouldRetry =
      attempt < maxRetries &&
      (error instanceof NetworkError || error instanceof TimeoutError);

    if (!shouldRetry) {
      throw error;
    }

    // 指数バックオフ
    const delay = RETRY_DELAY * Math.pow(2, attempt);
    await new Promise((resolve) => setTimeout(resolve, delay));

    logger.debug(`Retrying request (attempt ${attempt + 1}/${maxRetries})...`);
    return fetchWithRetry(url, options, attempt + 1);
  }
}

/**
 * レスポンスを処理
 */
async function handleResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type");
  const isJson = contentType?.includes("application/json");

  if (!response.ok) {
    let errorMessage = `HTTPエラー: ${response.status}`;
    let errorDetails;

    if (isJson) {
      try {
        const errorData = await response.json();
        errorMessage = errorData.message || errorData.error || errorMessage;
        errorDetails = errorData;
      } catch (e) {
        // JSONパースエラーは無視
      }
    }

    // 401の場合は認証エラー（Supabase 時もセッション破棄）
    if (response.status === 401) {
      await removeAuthTokens();
      throw new UnauthorizedError(errorMessage);
    }

    // 429の場合はレート制限エラー
    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After");
      const retryAfterSeconds = retryAfter
        ? parseInt(retryAfter, 10)
        : undefined;
      throw new RateLimitError(errorMessage, retryAfterSeconds);
    }

    throw new ApiError(response.status, errorMessage, errorDetails);
  }

  if (isJson) {
    const data: ApiResponse<T> = await response.json();

    if (data.success === false) {
      throw new ApiError(
        response.status,
        data.message || data.error || "APIエラーが発生しました",
        data
      );
    }

    // data.dataが存在する場合はそれを使用、存在しない場合はdata自体を使用
    // ただし、data.dataがundefinedの場合は空配列を返す（配列型の場合）
    let result = data.data;

    // data.dataが存在しない場合、data自体が配列の可能性をチェック
    if (result === undefined || result === null) {
      // data自体が配列の場合はそれを使用
      if (Array.isArray(data)) {
        result = data as unknown as T;
      } else {
        // data自体も配列でない場合、空配列を返す（配列型が期待される場合）
        logger.warn("[API] レスポンスデータがundefinedまたはnullです");
        // 配列型が期待される場合のデフォルト値
        return [] as unknown as T;
      }
    }

    return result as T;
  }

  return (await response.text()) as unknown as T;
}

// ============================================
// API Client Class
// ============================================

class ApiClient {
  private baseURL: string;
  private devMode: boolean;

  constructor(baseURL: string = API_URL, devMode: boolean = DEV_MODE) {
    this.baseURL = baseURL;
    this.devMode = devMode;
  }

  /**
   * 認証ヘッダーを取得
   * Supabase 設定時はセッションの access_token、未設定時は自前トークン
   */
  private async getAuthHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {};
    const tokens = await getAuthTokens();
    if (tokens?.accessToken) {
      headers["Authorization"] = `Bearer ${tokens.accessToken}`;
      // セキュリティ: 本番環境ではトークン情報を一切ログ出力しない
      if (__DEV__ && DEV_MODE) {
        // 開発環境のみで最小限の情報をログ出力（トークンの内容は出力しない）
        logger.debug(
          "[API] Authorization header added, token length:",
          tokens.accessToken.length
        );
      }
    } else {
      logger.warn(
        "[API] No access token found, request will be unauthenticated"
      );
    }
    return headers;
  }

  /**
   * GETリクエスト
   */
  async get<T = any>(endpoint: string, config: RequestConfig = {}): Promise<T> {
    const { skipAuth = false, ...options } = config;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...normalizeHeaders(options.headers),
    };

    if (!skipAuth) {
      const authHeaders = await this.getAuthHeaders();
      Object.assign(headers, authHeaders);
    }

    const url = `${this.baseURL}${endpoint}`;
    const response = await fetchWithRetry(url, {
      method: "GET",
      headers,
      ...options,
    });

    return handleResponse<T>(response);
  }

  /**
   * POSTリクエスト
   */
  async post<T = any>(
    endpoint: string,
    body?: any,
    config: RequestConfig = {}
  ): Promise<T> {
    const { skipAuth = false, ...options } = config;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...normalizeHeaders(options.headers),
    };

    if (!skipAuth) {
      const authHeaders = await this.getAuthHeaders();
      Object.assign(headers, authHeaders);
    }

    const url = `${this.baseURL}${endpoint}`;
    // Request bodies may contain credentials; log presence only.
    logger.debug(`[API] POST ${url}`, {
      hasAuth: !!headers.Authorization,
      hasBody: body !== undefined,
    });
    const response = await fetchWithRetry(url, {
      method: "POST",
      headers,
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    });

    return handleResponse<T>(response);
  }

  /**
   * PUTリクエスト
   */
  async put<T = any>(
    endpoint: string,
    body?: any,
    config: RequestConfig = {}
  ): Promise<T> {
    const { skipAuth = false, ...options } = config;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...normalizeHeaders(options.headers),
    };

    if (!skipAuth) {
      const authHeaders = await this.getAuthHeaders();
      Object.assign(headers, authHeaders);
    }

    const url = `${this.baseURL}${endpoint}`;
    const response = await fetchWithRetry(url, {
      method: "PUT",
      headers,
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    });

    return handleResponse<T>(response);
  }

  /**
   * PATCHリクエスト
   */
  async patch<T = any>(
    endpoint: string,
    body?: any,
    config: RequestConfig = {}
  ): Promise<T> {
    const { skipAuth = false, ...options } = config;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...normalizeHeaders(options.headers),
    };
    if (!skipAuth) {
      const authHeaders = await this.getAuthHeaders();
      Object.assign(headers, authHeaders);
    }
    const url = `${this.baseURL}${endpoint}`;
    const response = await fetchWithRetry(url, {
      method: "PATCH",
      headers,
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    });
    return handleResponse<T>(response);
  }

  /**
   * DELETEリクエスト
   */
  async delete<T = any>(
    endpoint: string,
    config: RequestConfig = {}
  ): Promise<T> {
    const { skipAuth = false, ...options } = config;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...normalizeHeaders(options.headers),
    };

    if (!skipAuth) {
      const authHeaders = await this.getAuthHeaders();
      Object.assign(headers, authHeaders);
    }

    const url = `${this.baseURL}${endpoint}`;
    const response = await fetchWithRetry(url, {
      method: "DELETE",
      headers,
      ...options,
    });

    return handleResponse<T>(response);
  }

  /**
   * 開発モードかチェック
   */
  isDevMode(): boolean {
    return this.devMode;
  }

  /**
   * ベースURLを取得
   */
  getBaseURL(): string {
    return this.baseURL;
  }
}

// ============================================
// Export
// ============================================

// シングルトンインスタンス
export const apiClient = new ApiClient();

// クラスもエクスポート（テスト用など）
export { ApiClient };

// トークン管理もエクスポート
export { getTokens, removeTokens, saveTokens };
