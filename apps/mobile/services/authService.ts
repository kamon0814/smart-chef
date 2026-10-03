/**
 * Authentication Service (Frontend)
 * - Supabase 設定時: 認証・トークンは Supabase Auth に依存
 * - 未設定時: 従来どおり自前 API (smart-chef-api) の JWT
 */

import { User } from "@/types";
import { RateLimitError } from "@/utils/errors";
import { logger } from "@/utils/logger";
import * as AppleAuthentication from "expo-apple-authentication";
import { makeRedirectUri } from "expo-auth-session";
import Constants from "expo-constants";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { API_URL } from "./apiConfig";
import * as secureStorage from "./secureStorage";
import { isSupabaseConfigured, supabase } from "./supabase";
import type { Session, User as SupabaseUser } from "@supabase/supabase-js";

// Expo Go では @react-native-google-signin は使用できないため、
// 条件付きインポートを使用
let GoogleSignin: any = null;
try {
  // Development Build または Standalone App の場合のみロード
  GoogleSignin =
    require("@react-native-google-signin/google-signin").GoogleSignin;
} catch {
  logger.debug("Google Sign In is not available in Expo Go");
}

// SecureStore のキーは英数字、ピリオド、ハイフン、アンダースコアのみ許可
const STORAGE_KEY = "smart_chef_auth_tokens";

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

WebBrowser.maybeCompleteAuthSession();

// ============================================
// Helpers
// ============================================

function tokensFromSession(session: Session): AuthTokens {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token ?? "",
  };
}

function userFromSupabaseUser(user: SupabaseUser): User {
  const name =
    user.user_metadata?.full_name ??
    user.user_metadata?.name ??
    user.user_metadata?.given_name ??
    user.email ??
    "ユーザー";

  return {
    id: user.id,
    email: user.email ?? "",
    name: typeof name === "string" ? name : "ユーザー",
  };
}

function userFromSupabaseSession(session: Session): User {
  return userFromSupabaseUser(session.user);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isApiUser(value: unknown): value is User {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.email === "string" &&
    typeof value.name === "string"
  );
}

function readApiData(value: unknown): unknown {
  return isRecord(value) && value.success === true ? value.data : null;
}

function readAuthTokens(value: unknown): AuthTokens | null {
  if (!isRecord(value) || typeof value.accessToken !== "string" || !value.accessToken) {
    return null;
  }
  return {
    accessToken: value.accessToken,
    refreshToken: typeof value.refreshToken === "string" ? value.refreshToken : "",
  };
}

function toErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === "string" && error.trim()) {
    return error;
  }

  if (error && typeof error === "object") {
    const maybeMessage = (error as { message?: unknown }).message;
    if (typeof maybeMessage === "string" && maybeMessage.trim()) {
      return maybeMessage;
    }
  }

  return fallback;
}

async function parseErrorMessageFromResponse(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.error === "string" && data.error) {
      return data.error;
    }
    if (typeof data?.message === "string" && data.message) {
      return data.message;
    }
    if (
      Array.isArray(data?.data) &&
      data.data.length > 0 &&
      typeof data.data[0]?.message === "string"
    ) {
      return data.data[0].message;
    }
  } catch {
    // ignore
  }

  return fallback;
}

function getAppScheme(): string {
  const scheme = Constants.expoConfig?.scheme;
  if (typeof scheme === "string" && scheme.trim().length > 0) {
    return scheme.trim();
  }
  if (Array.isArray(scheme) && typeof scheme[0] === "string") {
    const first = scheme[0].trim();
    if (first.length > 0) {
      return first;
    }
  }
  return "smartchefai";
}

function getSupabaseRedirectUrl(): string {
  const configured = process.env.EXPO_PUBLIC_SUPABASE_REDIRECT_URL?.trim();
  if (configured) {
    return configured;
  }

  return makeRedirectUri({
    scheme: getAppScheme(),
    path: "auth/callback",
  });
}

function getSupabasePasswordResetRedirectUrl(): string {
  const configured =
    process.env.EXPO_PUBLIC_SUPABASE_PASSWORD_RESET_REDIRECT_URL?.trim();
  if (configured) {
    return configured;
  }

  return makeRedirectUri({
    scheme: getAppScheme(),
    path: "reset-password",
  });
}

function parseAuthCallbackParams(url: string): URLSearchParams {
  const merged = new URLSearchParams();

  try {
    const parsedUrl = new URL(url);
    parsedUrl.searchParams.forEach((value, key) => merged.set(key, value));

    const hash = parsedUrl.hash.replace(/^#/, "");
    if (hash) {
      const hashParams = new URLSearchParams(hash);
      hashParams.forEach((value, key) => merged.set(key, value));
    }
    return merged;
  } catch {
    const parsed = Linking.parse(url);
    const params = parsed.queryParams ?? {};
    Object.entries(params).forEach(([key, value]) => {
      if (typeof value === "string") {
        merged.set(key, value);
      } else if (Array.isArray(value) && typeof value[0] === "string") {
        merged.set(key, value[0]);
      }
    });
    return merged;
  }
}

async function getSupabaseSessionWithRetry(): Promise<Session | null> {
  if (!isSupabaseConfigured() || !supabase) {
    return null;
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error) {
        logger.error(
          `[Auth] Supabase getSession error (attempt ${attempt + 1}/3):`,
          error
        );
      } else if (session) {
        return session;
      } else {
        logger.warn(
          `[Auth] No Supabase session found (attempt ${attempt + 1}/3)`
        );
      }
    } catch (error) {
      logger.error(
        `[Auth] Error getting Supabase session (attempt ${attempt + 1}/3):`,
        error
      );
    }

    if (attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  return null;
}

async function getApiCurrentUser(accessToken: string): Promise<User | null> {
  try {
    const response = await fetch(`${API_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      return null;
    }

    const user = readApiData(await response.json());
    return isApiUser(user) ? user : null;
  } catch (error) {
    // API が到達不能でも Supabase セッションのユーザー情報で継続できるため、
    // 非致命ログとして扱う（開発時の赤エラーオーバーレイを避ける）
    logger.warn("Get API current user error (fallback to Supabase user):", error);
    return null;
  }
}

function getSupabaseSignInErrorMessage(error: unknown, providerLabel: string): string {
  const message = toErrorMessage(error, `${providerLabel}認証に失敗しました`);

  if (message.includes("Provider") && message.includes("is not enabled")) {
    return `${providerLabel}ログインが有効化されていません。Supabase の Authentication > Providers で設定してください。`;
  }

  if (message.includes("Unacceptable audience")) {
    return `${providerLabel}の設定に不整合があります。Supabase Providers の Client IDs 設定を確認してください。`;
  }

  if (providerLabel === "Google" && message.toLowerCase().includes("nonce")) {
    return (
      "Googleログインの nonce 設定が一致していません。Supabase の " +
      "Authentication > Sign In / Providers > Google で「Skip nonce checks」を有効化するか、" +
      "モバイルは signInWithOAuth フローへ切り替えてください。"
    );
  }

  return message;
}

function getSessionFromIdTokenResult(
  data: { session: Session | null } | null
): Session | null {
  if (data?.session) {
    return data.session;
  }

  return null;
}

function matchesRedirectUrl(url: string, expectedUrl: string): boolean {
  try {
    const actual = new URL(url);
    const expected = new URL(expectedUrl);
    return (
      actual.protocol === expected.protocol &&
      actual.host === expected.host &&
      actual.pathname === expected.pathname &&
      !actual.username && !actual.password
    );
  } catch {
    return false;
  }
}

/** PKCE のリセットリンクは type ではなく code を返す。トークン入り URL は受け付けない。 */
export function isPasswordRecoveryLink(url: string): boolean {
  if (!matchesRedirectUrl(url, getSupabasePasswordResetRedirectUrl())) return false;
  const params = parseAuthCallbackParams(url);
  return !!params.get("code") &&
    !params.has("access_token") && !params.has("refresh_token") &&
    (!params.has("type") || params.get("type") === "recovery");
}

async function getSessionFromOAuthCallback(
  callbackUrl: string,
  expectedUrl: string,
  requireRecovery = false
): Promise<Session> {
  if (!supabase) {
    throw new Error("Supabaseが設定されていません");
  }

  if (!matchesRedirectUrl(callbackUrl, expectedUrl)) {
    throw new Error("認証リンクの送信先が不正です");
  }
  const params = parseAuthCallbackParams(callbackUrl);
  const callbackError =
    params.get("error_description") ?? params.get("error") ?? null;
  if (callbackError) {
    throw new Error(callbackError);
  }

  if (params.has("access_token") || params.has("refresh_token")) {
    throw new Error("この認証リンクは使用できません。認証をやり直してください");
  }
  const code = params.get("code");
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.session) {
      const msg = toErrorMessage(error, "認証セッションの確立に失敗しました");
      if (error) {
        logger.warn("exchangeCodeForSession failed", { message: (error as { message?: string }).message });
      }
      throw new Error(msg);
    }
    // redirectType は URL の申告ではなく、SDK が端末内の verifier と共に保存した用途。
    if (requireRecovery && (data as { redirectType?: string }).redirectType !== "PASSWORD_RECOVERY") {
      await supabase.auth.signOut();
      throw new Error("リセットリンクが無効、または期限切れです");
    }
    return data.session;
  }

  throw new Error("認証コードがありません。認証をやり直してください");
}

async function signInWithGoogleViaSupabaseOAuth(): Promise<{
  user: User;
  tokens: AuthTokens;
}> {
  if (!supabase) {
    throw new Error("Supabaseが設定されていません");
  }

  const redirectTo = getSupabaseRedirectUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error || !data?.url) {
    throw new Error(getSupabaseSignInErrorMessage(error, "Google"));
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success" || !result.url) {
    // type === "dismiss" はリダイレクト先が一致せずブラウザが閉じた場合に多い
    if (result.type === "dismiss") {
      logger.warn("Google OAuth dismissed (redirect may not match)", {
        redirectTo,
      });
      throw new Error(
        "Googleログインのリダイレクトに失敗しました。Supabase の Redirect URLs に " +
          redirectTo +
          " が含まれているか確認してください。"
      );
    }
    throw new Error("Googleログインがキャンセルされました");
  }

  const session = await getSessionFromOAuthCallback(result.url, redirectTo);
  const tokens = tokensFromSession(session);
  await saveTokens(tokens);

  const apiUser = await getApiCurrentUser(tokens.accessToken);
  return {
    user: apiUser ?? userFromSupabaseSession(session),
    tokens,
  };
}

// ============================================
// Token Management
// ============================================

/**
 * トークンを保存
 */
export async function saveTokens(tokens: AuthTokens): Promise<void> {
  await secureStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
}

/**
 * トークンを取得（API の Authorization 用）
 * Supabase 設定時はセッションを優先し、なければローカル保存を使用
 */
export async function getTokens(): Promise<AuthTokens | null> {
  if (isSupabaseConfigured() && supabase) {
    const session = await getSupabaseSessionWithRetry();
    if (session) {
      if (__DEV__ && process.env.EXPO_PUBLIC_DEV_MODE === "true") {
        logger.debug(
          "[Auth] Token from Supabase session, length:",
          session.access_token.length,
          "user ID:",
          session.user.id
        );
      }
      return tokensFromSession(session);
    }
  }

  // Supabase セッションがない場合はローカル保存を参照
  try {
    const data = await secureStorage.getItem(STORAGE_KEY);
    if (data) {
      if (__DEV__ && process.env.EXPO_PUBLIC_DEV_MODE === "true") {
        logger.debug("[Auth] Token from storage");
      }
      return JSON.parse(data);
    }
  } catch (error) {
    logger.error("[Auth] Error reading from storage:", error);
  }

  logger.warn("[Auth] No token found in Supabase session or storage");
  return null;
}

/**
 * トークンを削除（ログアウト時または 401 時）
 * Supabase 設定時は signOut + ローカル削除、未設定時はローカルのみ
 */
export async function removeTokens(): Promise<void> {
  if (isSupabaseConfigured() && supabase) {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      logger.error("[Auth] Supabase signOut error:", error);
    }
  }

  await secureStorage.removeItem(STORAGE_KEY);
}

// ============================================
// Google Sign In
// ============================================

/**
 * Google Sign Inの設定
 */
export function configureGoogleSignIn() {
  if (isSupabaseConfigured() && supabase) {
    return;
  }

  if (!GoogleSignin) {
    logger.debug("Google Sign In is not available (Expo Go)");
    return;
  }

  try {
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      // AndroidはwebClientIdを使用
    });
  } catch (error) {
    logger.error("Failed to configure Google Sign In:", error);
  }
}

/**
 * Googleでサインイン
 * Supabase 設定時は OAuth フロー、未設定時は従来のバックエンドAPI検証
 */
export async function signInWithGoogle(): Promise<{
  user: User;
  tokens: AuthTokens;
}> {
  if (isSupabaseConfigured() && supabase) {
    try {
      return await signInWithGoogleViaSupabaseOAuth();
    } catch (error) {
      logger.warn("Google Sign In Error:", error);
      throw error;
    }
  }

  // Expo Go では使用できないことを通知
  if (!GoogleSignin) {
    throw new Error(
      "Google Sign In は Expo Go では利用できません。\n" +
        "開発ビルド (npx expo run:ios/android) または\n" +
        "メール/パスワード認証をご利用ください。"
    );
  }

  try {
    await GoogleSignin.hasPlayServices();
    const userInfo = await GoogleSignin.signIn();

    if (!userInfo.data?.idToken) {
      throw new Error("Google IDトークンが取得できませんでした");
    }

    const idToken = userInfo.data.idToken;

    if (__DEV__) {
      logger.debug("[Auth] Google Sign In - using backend API verification");
    }

    const response = await fetch(`${API_URL}/api/auth/google/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        idToken,
      }),
    });

    if (!response.ok) {
      const errorMessage = await parseErrorMessageFromResponse(
        response,
        "Google認証に失敗しました"
      );

      // 429エラーの場合はRateLimitErrorを投げる
      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        const retryAfterSeconds = retryAfter
          ? parseInt(retryAfter, 10)
          : undefined;
        throw new RateLimitError(errorMessage, retryAfterSeconds);
      }

      throw new Error(errorMessage);
    }

    const data = await response.json();

    if (!data.success || !data.data) {
      throw new Error("Google認証のレスポンスが不正です");
    }

    const { user, tokens } = data.data;

    if (!user || !tokens) {
      throw new Error("ユーザー情報またはトークンが取得できませんでした");
    }

    await saveTokens(tokens);

    return { user, tokens };
  } catch (error: unknown) {
    logger.warn("Google Sign In Error:", error);
    throw error;
  }
}

/**
 * Googleサインアウト
 */
export async function signOutGoogle(): Promise<void> {
  if (!GoogleSignin) {
    return;
  }

  try {
    await GoogleSignin.signOut();
  } catch (error) {
    logger.error("Google Sign Out Error:", error);
  }
}

// ============================================
// Apple Sign In
// ============================================

/**
 * Apple Sign Inが利用可能かチェック
 */
export async function isAppleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== "ios") {
    return false;
  }
  return await AppleAuthentication.isAvailableAsync();
}

/**
 * Appleでサインイン
 * Supabase 設定時は signInWithIdToken、未設定時は従来のバックエンドAPI検証
 */
export async function signInWithApple(): Promise<{
  user: User;
  tokens: AuthTokens;
}> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    if (!credential.identityToken) {
      throw new Error("Apple Identityトークンが取得できませんでした");
    }

    if (isSupabaseConfigured() && supabase) {
      const signInPayload: {
        provider: "apple";
        token: string;
        nonce?: string;
      } = {
        provider: "apple",
        token: credential.identityToken,
      };

      const credentialNonce = (credential as { nonce?: unknown }).nonce;
      if (typeof credentialNonce === "string" && credentialNonce.length > 0) {
        signInPayload.nonce = credentialNonce;
      }

      const { data, error } = await supabase.auth.signInWithIdToken(
        signInPayload
      );

      if (error) {
        throw new Error(getSupabaseSignInErrorMessage(error, "Apple"));
      }

      const session = getSessionFromIdTokenResult(data);
      if (!session) {
        const fallbackSession = await getSupabaseSessionWithRetry();
        if (!fallbackSession) {
          throw new Error("Apple認証セッションを取得できませんでした");
        }

        const fallbackTokens = tokensFromSession(fallbackSession);
        await saveTokens(fallbackTokens);

        return {
          user: userFromSupabaseSession(fallbackSession),
          tokens: fallbackTokens,
        };
      }

      const tokens = tokensFromSession(session);
      await saveTokens(tokens);

      return {
        user: userFromSupabaseSession(session),
        tokens,
      };
    }

    logger.debug("[Auth] Apple Sign In - using backend API verification");

    const response = await fetch(`${API_URL}/api/auth/apple/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        identityToken: credential.identityToken,
        authorizationCode: credential.authorizationCode,
        user: credential.user,
        fullName: credential.fullName
          ? {
              givenName: credential.fullName.givenName || undefined,
              familyName: credential.fullName.familyName || undefined,
            }
          : undefined,
        email: credential.email || undefined,
      }),
    });

    if (!response.ok) {
      const errorMessage = await parseErrorMessageFromResponse(
        response,
        "Apple認証に失敗しました"
      );

      // 429エラーの場合はRateLimitErrorを投げる
      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        const retryAfterSeconds = retryAfter
          ? parseInt(retryAfter, 10)
          : undefined;
        throw new RateLimitError(errorMessage, retryAfterSeconds);
      }

      throw new Error(errorMessage);
    }

    const data = await response.json();

    if (!data.success || !data.data) {
      throw new Error("Apple認証のレスポンスが不正です");
    }

    const { user, tokens } = data.data;

    if (!user || !tokens) {
      throw new Error("ユーザー情報またはトークンが取得できませんでした");
    }

    await saveTokens(tokens);

    return { user, tokens };
  } catch (error: any) {
    if (error.code === "ERR_REQUEST_CANCELED") {
      throw new Error("Apple Sign Inがキャンセルされました");
    }
    logger.error("Apple Sign In Error:", error);
    throw error;
  }
}

// ============================================
// Email/Password Authentication
// ============================================

/** ログイン結果（throw せず返すことでエラーオーバーレイを防ぐ） */
export type SignInResult =
  | { ok: true; user: User; tokens: AuthTokens }
  | { ok: false; message: string };

export type SignUpWithEmailResult =
  | {
      email: string;
      requiresEmailVerification: true;
      emailSent: boolean;
    }
  | {
      email: string;
      requiresEmailVerification: false;
      user: User;
      tokens: AuthTokens;
    };

/**
 * パスワードリセットメールを送信
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const normalizedEmail = email.trim();

  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase.auth.resetPasswordForEmail(
      normalizedEmail,
      {
        redirectTo: getSupabasePasswordResetRedirectUrl(),
      }
    );
    if (error) {
      throw new Error(
        toErrorMessage(error, "パスワードリセットメールの送信に失敗しました")
      );
    }
    return;
  }

  const response = await fetch(`${API_URL}/api/auth/forgot-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: normalizedEmail }),
  });

  if (!response.ok) {
    const message = await parseErrorMessageFromResponse(
      response,
      "パスワードリセットメールの送信に失敗しました"
    );
    throw new Error(message);
  }
}

/**
 * パスワードリセット: メールのリンク(Recovery URL)からセッションを確立し、新しいパスワードを設定する
 */
export async function resetPasswordFromRecoveryLink(
  recoveryUrl: string,
  newPassword: string
): Promise<void> {
  if (!isSupabaseConfigured() || !supabase) {
    throw new Error("Supabaseが設定されていません");
  }

  const nextPassword = newPassword.trim();
  if (nextPassword.length < 8) {
    throw new Error("パスワードは8文字以上にしてください");
  }

  if (!isPasswordRecoveryLink(recoveryUrl)) {
    throw new Error("リセットリンクが無効、または期限切れです");
  }

  const session = await getSessionFromOAuthCallback(
    recoveryUrl,
    getSupabasePasswordResetRedirectUrl(),
    true
  );
  const tokens = tokensFromSession(session);
  await saveTokens(tokens);

  const { error } = await supabase.auth.updateUser({
    password: nextPassword,
  });
  if (error) {
    throw new Error(
      toErrorMessage(error, "パスワードの更新に失敗しました")
    );
  }
}

/**
 * 確認メールを再送
 */
export async function resendVerificationEmail(email: string): Promise<void> {
  const normalizedEmail = email.trim();

  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: normalizedEmail,
    });

    if (error) {
      throw new Error(toErrorMessage(error, "確認メールの再送に失敗しました"));
    }

    return;
  }

  const response = await fetch(`${API_URL}/api/auth/resend-verification`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: normalizedEmail }),
  });

  if (!response.ok) {
    const message = await parseErrorMessageFromResponse(
      response,
      "確認メールの再送に失敗しました"
    );
    throw new Error(message);
  }
}

/**
 * メールアドレスとパスワードでログイン
 * Supabase 設定時は Supabase Auth、未設定時はバックエンドAPIで認証を行う
 */
export async function signInWithEmail(
  email: string,
  password: string
): Promise<SignInResult> {
  const normalizedEmail = email.trim();

  if (isSupabaseConfigured() && supabase) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error) {
        return {
          ok: false,
          message: toErrorMessage(error, "ログインに失敗しました"),
        };
      }

      if (!data.session || !data.user) {
        return { ok: false, message: "ログイン情報の取得に失敗しました" };
      }

      const tokens = tokensFromSession(data.session);
      await saveTokens(tokens);

      const apiUser = await getApiCurrentUser(tokens.accessToken);
      const user = apiUser ?? userFromSupabaseUser(data.user);

      return { ok: true, user, tokens };
    } catch (error) {
      return {
        ok: false,
        message: toErrorMessage(error, "ログインに失敗しました"),
      };
    }
  }

  logger.debug("[Auth] Email/Password Sign In - using backend API verification");

  try {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: normalizedEmail, password }),
    });

    if (!response.ok) {
      const errorMessage = await parseErrorMessageFromResponse(
        response,
        "ログインに失敗しました"
      );
      return { ok: false, message: errorMessage };
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      return { ok: false, message: "ログインのレスポンスが不正です" };
    }

    const responseData = readApiData(data);
    if (!isRecord(responseData)) {
      return { ok: false, message: "ログインのレスポンスが不正です" };
    }

    const tokens = readAuthTokens(responseData.tokens);
    if (!tokens) {
      return { ok: false, message: "ログインのレスポンスが不正です" };
    }

    if (isApiUser(responseData.user)) {
      await saveTokens(tokens);
      return { ok: true, user: responseData.user, tokens };
    }

    // 旧 API はログイン応答に user を含まない場合があるため /me で補完する。
    // ユーザーが確定するまでトークンを保存せず、不完全なログイン状態を残さない。
    const userResponse = await fetch(`${API_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${tokens.accessToken}`,
      },
    });

    if (!userResponse.ok) {
      return { ok: false, message: "ユーザー情報の取得に失敗しました" };
    }

    let userData: unknown;
    try {
      userData = await userResponse.json();
    } catch {
      return { ok: false, message: "ユーザー情報の取得に失敗しました" };
    }

    const user = readApiData(userData);
    if (!isApiUser(user)) {
      return { ok: false, message: "ユーザー情報の取得に失敗しました" };
    }

    await saveTokens(tokens);
    return { ok: true, user, tokens };
  } catch (error) {
    // ネットワークエラー等、いかなる例外も throw せず結果で返す（エラーオーバーレイ防止）
    return {
      ok: false,
      message: toErrorMessage(error, "ログインに失敗しました"),
    };
  }
}

/**
 * ユーザー登録
 * Supabase 設定時は Supabase Auth、未設定時はバックエンドAPIで登録を行う
 */
export async function signUpWithEmail(
  email: string,
  password: string,
  name: string
): Promise<SignUpWithEmailResult> {
  const normalizedEmail = email.trim();

  if (isSupabaseConfigured() && supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          name,
          full_name: name,
        },
      },
    });

    if (error) {
      throw new Error(toErrorMessage(error, "ユーザー登録に失敗しました"));
    }

    // Supabase 側で「Confirm email」をOFFにしている場合は session が返り、即ログインできる
    if (data.session) {
      const tokens = tokensFromSession(data.session);
      await saveTokens(tokens);

      const apiUser = await getApiCurrentUser(tokens.accessToken);
      const fallbackUser = userFromSupabaseSession(data.session);

      return {
        email: data.user?.email ?? normalizedEmail,
        requiresEmailVerification: false,
        user: apiUser ?? fallbackUser,
        tokens,
      };
    }

    return {
      email: data.user?.email ?? normalizedEmail,
      requiresEmailVerification: true,
      emailSent: true,
    };
  }

  if (__DEV__) {
    logger.debug("[Auth] Email/Password Sign Up - using backend API verification");
  }

  const response = await fetch(`${API_URL}/api/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: normalizedEmail, password, name }),
  });

  if (!response.ok) {
    const errorMessage = await parseErrorMessageFromResponse(
      response,
      "ユーザー登録に失敗しました"
    );
    throw new Error(errorMessage);
  }

  const data = await response.json();

  // レスポンス構造を正規化: { success: true, data: { email, requiresEmailVerification, emailSent } }
  if (!data.success || !data.data) {
    throw new Error("ユーザー登録のレスポンスが不正です");
  }

  const { email: registeredEmail, requiresEmailVerification, emailSent } =
    data.data;

  if (
    typeof registeredEmail !== "string" ||
    requiresEmailVerification !== true
  ) {
    throw new Error("ユーザー登録のレスポンスが不正です");
  }

  return {
    email: registeredEmail,
    requiresEmailVerification: true,
    emailSent: !!emailSent,
  };
}

/**
 * サインアウト
 */
export async function signOut(): Promise<void> {
  if (isSupabaseConfigured() && supabase) {
    await removeTokens();
    try {
      await signOutGoogle();
    } catch {
      // Ignore
    }
    return;
  }

  const tokens = await getTokens();

  if (tokens?.refreshToken) {
    try {
      await fetch(`${API_URL}/api/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refreshToken: tokens.refreshToken }),
      });
    } catch (error) {
      logger.error("Logout API Error:", error);
    }
  }

  await removeTokens();

  try {
    await signOutGoogle();
  } catch {
    // Ignore
  }
}

/**
 * アクセストークンをリフレッシュ
 */
export async function refreshAccessToken(): Promise<AuthTokens | null> {
  if (isSupabaseConfigured() && supabase) {
    const { data, error } = await supabase.auth.refreshSession();

    if (error || !data.session) {
      logger.error("[Auth] Supabase refresh session error:", error);
      return null;
    }

    const tokens = tokensFromSession(data.session);
    await saveTokens(tokens);
    return tokens;
  }

  const tokens = await getTokens();

  if (!tokens || !tokens.refreshToken) {
    return null;
  }

  try {
    const response = await fetch(`${API_URL}/api/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refreshToken: tokens.refreshToken }),
    });

    if (!response.ok) {
      await removeTokens();
      return null;
    }

    const data = await response.json();

    // レスポンス構造を正規化: { success: true, data: { accessToken, refreshToken } }
    if (!data.success || !data.data) {
      await removeTokens();
      return null;
    }

    const newTokens = data.data;
    await saveTokens(newTokens);
    return newTokens;
  } catch (error) {
    logger.error("Refresh Token Error:", error);
    await removeTokens();
    return null;
  }
}

/**
 * トークンの有効性をチェックして、必要に応じてリフレッシュ
 */
export async function ensureValidToken(): Promise<boolean> {
  if (isSupabaseConfigured() && supabase) {
    const session = await getSupabaseSessionWithRetry();
    if (session) {
      return true;
    }

    const refreshedTokens = await refreshAccessToken();
    return !!refreshedTokens;
  }

  const tokens = await getTokens();

  if (!tokens) {
    return false;
  }

  try {
    const response = await fetch(`${API_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${tokens.accessToken}`,
      },
    });

    if (response.ok) {
      return true;
    }

    if (response.status === 401) {
      const newTokens = await refreshAccessToken();
      return newTokens !== null;
    }

    return false;
  } catch (error) {
    logger.error("Ensure Valid Token Error:", error);
    return false;
  }
}

/**
 * アカウント削除
 * バックエンドでユーザーおよび関連データを削除し、ローカルのトークンとGoogleサインアウトを行う。
 * Supabase 運用時は、バックエンド側で Supabase Auth ユーザーの削除を実装してください。
 */
export async function deleteAccount(): Promise<void> {
  const tokens = await getTokens();
  if (!tokens?.accessToken) {
    throw new Error("ログインしていません");
  }

  const response = await fetch(`${API_URL}/api/auth/account`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokens.accessToken}`,
    },
  });

  if (!response.ok) {
    const errorMessage = await parseErrorMessageFromResponse(
      response,
      "アカウントの削除に失敗しました"
    );
    throw new Error(errorMessage);
  }

  await removeTokens();
  try {
    await signOutGoogle();
  } catch {
    // ignore
  }
}

/**
 * 現在のユーザー情報を取得
 * Supabase 設定時は Supabase セッションを優先し、API /auth/me が取得できればそちらを返す
 */
export async function getCurrentUser(): Promise<User | null> {
  if (isSupabaseConfigured() && supabase) {
    const session = await getSupabaseSessionWithRetry();
    if (!session) {
      return null;
    }

    const apiUser = await getApiCurrentUser(session.access_token);
    if (apiUser) {
      return apiUser;
    }

    return userFromSupabaseSession(session);
  }

  const isValid = await ensureValidToken();
  if (!isValid) {
    return null;
  }

  const tokens = await getTokens();
  if (!tokens) {
    return null;
  }

  try {
    const response = await fetch(`${API_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${tokens.accessToken}`,
      },
    });

    if (!response.ok) {
      await removeTokens();
      return null;
    }

    const data = await response.json();

    if (!data.success || !data.data) {
      await removeTokens();
      return null;
    }

    return data.data;
  } catch (error) {
    logger.error("Get Current User Error:", error);
    await removeTokens();
    return null;
  }
}
