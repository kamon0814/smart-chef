/**
 * Authentication Service
 */

import { createHash, randomBytes } from "node:crypto";
import prisma from "../config/database.js";
import { env } from "../config/env.js";
import { getSupabaseAdmin, isSupabaseConfigured } from "../config/supabase.js";
import type {
  AuthTokens,
  LoginRequest,
  RegisterRequest,
  User,
} from "../types/index.js";
import { UnauthorizedError, ValidationError } from "../utils/errors.js";
import { generateAccessToken, generateRefreshToken } from "../utils/jwt.js";
import { logger } from "../utils/logger.js";
import {
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
} from "../utils/password.js";
import { sendVerificationEmail } from "./emailService.js";

interface RegisterResult {
  email: string;
  requiresEmailVerification: true;
  emailSent: boolean;
}

type VerifyEmailResult =
  | { ok: true; alreadyVerified: boolean }
  | { ok: false; reason: "invalid" | "expired" };

/**
 * ユーザー登録
 */
export async function register(data: RegisterRequest): Promise<RegisterResult> {
  // メールアドレスは入力形式を保持（trimのみ）
  const normalizedEmail = data.email.trim();
  const normalizedName = data.name.trim();

  if (!normalizedName) {
    throw new ValidationError("名前を入力してください");
  }

  // パスワード強度をチェック
  const passwordValidation = validatePasswordStrength(data.password);
  if (!passwordValidation.valid) {
    throw new ValidationError(
      "パスワードが要件を満たしていません",
      passwordValidation.errors
    );
  }

  // メールアドレスの重複チェック（大文字小文字を区別しない）
  const existingUser = await prisma.user.findFirst({
    where: {
      email: {
        equals: normalizedEmail,
        mode: "insensitive",
      },
    },
  });

  if (existingUser) {
    throw new ValidationError("このメールアドレスは既に登録されています");
  }

  // パスワードをハッシュ化
  const hashedPassword = await hashPassword(data.password);

  // PostgreSQLの場合、idを明示的に生成する必要がある場合があるため、nanoidを使用
  const { nanoid } = await import("nanoid");
  const { rawToken, hashedToken, expiresAt } = createEmailVerificationToken();

  // ユーザーを作成
  const user = await prisma.user.create({
    data: {
      id: nanoid(), // Explicitly generating ID
      email: normalizedEmail,
      password: hashedPassword,
      name: normalizedName,
      emailVerified: false,
      emailVerificationToken: hashedToken,
      emailVerificationExpiresAt: expiresAt,
    },
  });

  const verifyUrl = buildEmailVerificationUrl(rawToken);
  const emailSent = await sendVerificationEmail({
    to: user.email,
    name: user.name,
    verificationUrl: verifyUrl,
  });

  if (!emailSent) {
    logger.warn("[Auth] Verification email could not be sent on register", {
      userId: user.id,
      email: user.email,
    });
  }

  return {
    email: user.email,
    requiresEmailVerification: true,
    emailSent,
  };
}

/**
 * ログイン
 */
export async function login(data: LoginRequest): Promise<{
  tokens: AuthTokens;
  user: User;
}> {
  // メールアドレスは入力形式を保持（trimのみ）
  const normalizedEmail = data.email.trim();

  // ユーザーを取得（大文字小文字を区別しない）
  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: normalizedEmail,
        mode: "insensitive",
      },
    },
  });

  if (!user) {
    throw new UnauthorizedError(
      "メールアドレスまたはパスワードが正しくありません"
    );
  }

  // パスワードを検証
  const isPasswordValid = await verifyPassword(data.password, user.password);

  if (!isPasswordValid) {
    throw new UnauthorizedError(
      "メールアドレスまたはパスワードが正しくありません"
    );
  }

  if (!user.emailVerified) {
    throw new UnauthorizedError(
      "メールアドレスの確認が完了していません。確認メールを再送してからログインしてください。"
    );
  }

  // トークンを生成
  const accessToken = generateAccessToken({
    userId: user.id,
    email: user.email,
  });

  const refreshToken = generateRefreshToken({
    userId: user.id,
    email: user.email,
  });

  // リフレッシュトークンをデータベースに保存
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt,
    },
  });

  // ユーザー情報を取得（パスワードを除く）
  const userData = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      email: true,
      name: true,
      avatar: true,
      preferences: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return {
    tokens: { accessToken, refreshToken },
    user: userData as User,
  };
}

/**
 * トークンをリフレッシュ
 */
export async function refreshAccessToken(
  refreshToken: string
): Promise<AuthTokens> {
  // リフレッシュトークンをデータベースから取得
  const tokenRecord = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
  });

  if (!tokenRecord) {
    throw new UnauthorizedError("無効なリフレッシュトークンです");
  }

  // 有効期限をチェック
  if (tokenRecord.expiresAt < new Date()) {
    // 期限切れのトークンを削除
    await prisma.refreshToken.delete({
      where: { id: tokenRecord.id },
    });

    throw new UnauthorizedError("リフレッシュトークンの有効期限が切れています");
  }

  // ユーザーを取得
  const user = await prisma.user.findUnique({
    where: { id: tokenRecord.userId },
  });

  if (!user) {
    throw new UnauthorizedError("ユーザーが見つかりません");
  }

  // 新しいトークンを生成
  const newAccessToken = generateAccessToken({
    userId: user.id,
    email: user.email,
  });

  const newRefreshToken = generateRefreshToken({
    userId: user.id,
    email: user.email,
  });

  // 古いリフレッシュトークンを削除
  await prisma.refreshToken.delete({
    where: { id: tokenRecord.id },
  });

  // 新しいリフレッシュトークンを保存
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  await prisma.refreshToken.create({
    data: {
      token: newRefreshToken,
      userId: user.id,
      expiresAt,
    },
  });

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
}

/**
 * ログアウト
 */
export async function logout(refreshToken: string): Promise<void> {
  await prisma.refreshToken.deleteMany({
    where: { token: refreshToken },
  });
}

/**
 * パスワードリセットメール送信
 *
 * セキュリティ上、対象ユーザーが存在しない場合もエラーにはしない。
 * Supabase Auth が設定されている場合のみ実際にメール送信を試みる。
 */
export async function requestPasswordReset(email: string): Promise<void> {
  // メールアドレスは入力形式を保持（trimのみ）
  const normalizedEmail = email.trim();
  if (!normalizedEmail) {
    return;
  }

  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: normalizedEmail,
        mode: "insensitive",
      },
    },
    select: { email: true },
  });

  if (!user) {
    return;
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return;
  }

  const { error } = await supabaseAdmin.auth.resetPasswordForEmail(user.email);
  if (error) {
    // 送信失敗時もユーザー存在有無は秘匿し、ログのみ残す
    console.error(
      `[Auth] Failed to send password reset email (${user.email}):`,
      error
    );
  }
}

/**
 * メールアドレス確認
 */
export async function verifyEmail(token: string): Promise<VerifyEmailResult> {
  const hashedToken = hashVerificationToken(token);
  if (!hashedToken) {
    return { ok: false, reason: "invalid" };
  }

  const user = await prisma.user.findUnique({
    where: { emailVerificationToken: hashedToken },
    select: {
      id: true,
      emailVerified: true,
      emailVerificationExpiresAt: true,
    },
  });

  if (!user) {
    return { ok: false, reason: "invalid" };
  }

  if (user.emailVerified) {
    return { ok: true, alreadyVerified: true };
  }

  if (
    !user.emailVerificationExpiresAt ||
    user.emailVerificationExpiresAt < new Date()
  ) {
    return { ok: false, reason: "expired" };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      emailVerifiedAt: new Date(),
      emailVerificationToken: null,
      emailVerificationExpiresAt: null,
    },
  });

  return { ok: true, alreadyVerified: false };
}

/**
 * 確認メール再送
 *
 * セキュリティ上、対象ユーザーが存在しない場合や確認済みの場合も成功扱いで返す。
 */
export async function resendEmailVerification(email: string): Promise<void> {
  // メールアドレスは入力形式を保持（trimのみ）
  const normalizedEmail = email.trim();
  if (!normalizedEmail) {
    return;
  }

  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: normalizedEmail,
        mode: "insensitive",
      },
    },
    select: {
      id: true,
      email: true,
      name: true,
      emailVerified: true,
    },
  });

  if (!user || user.emailVerified) {
    return;
  }

  const { rawToken, hashedToken, expiresAt } = createEmailVerificationToken();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerificationToken: hashedToken,
      emailVerificationExpiresAt: expiresAt,
    },
  });

  const verifyUrl = buildEmailVerificationUrl(rawToken);
  const emailSent = await sendVerificationEmail({
    to: user.email,
    name: user.name,
    verificationUrl: verifyUrl,
  });

  if (!emailSent) {
    logger.warn("[Auth] Verification email resend failed", {
      userId: user.id,
      email: user.email,
    });
  }
}

/**
 * 現在のユーザー情報を取得
 */
export async function getCurrentUser(userId: string): Promise<User> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      avatar: true,
      preferences: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    throw new UnauthorizedError("ユーザーが見つかりません");
  }

  return user as User;
}

function createEmailVerificationToken(): {
  rawToken: string;
  hashedToken: string;
  expiresAt: Date;
} {
  const rawToken = randomBytes(32).toString("hex");
  const hashedToken = hashVerificationToken(rawToken);
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + env.email.verificationExpiresHours);
  return { rawToken, hashedToken, expiresAt };
}

function hashVerificationToken(token: string): string {
  const normalized = token.trim();
  if (!normalized) {
    return "";
  }
  return createHash("sha256").update(normalized).digest("hex");
}

function buildEmailVerificationUrl(rawToken: string): string {
  const url = new URL(env.email.verifyBaseUrl);
  url.searchParams.set("token", rawToken);
  return url.toString();
}

/**
 * UUID形式かどうかをチェックする
 */
function isUUID(str: string): boolean {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

/**
 * アカウント削除
 * 当該ユーザーのリフレッシュトークン・利用回数データを削除したうえでユーザーを削除する。
 * User に紐づく FridgeItem, ShoppingItem, FavoriteRecipe, ScanHistory は Prisma の onDelete: Cascade で削除される。
 * Supabase 設定時は、Supabase Auth からもユーザーを削除する（UUID形式のuserIdの場合のみ）。
 */
export async function deleteAccount(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new UnauthorizedError("ユーザーが見つかりません");
  }

  // リフレッシュトークンを削除（User にリレーションがないため手動削除）
  await prisma.refreshToken.deleteMany({
    where: { userId },
  });

  // 利用回数（identifier が userId のレコード）を削除
  await prisma.dailyUsage.deleteMany({
    where: { identifier: userId },
  });

  // ユーザー削除（Cascade で fridgeItems, shoppingItems, favoriteRecipes, scanHistory が削除される）
  await prisma.user.delete({
    where: { id: userId },
  });

  // Supabase Auth からもユーザーを削除（設定されている場合のみ、かつuserIdがUUID形式の場合のみ）
  // Google/Apple認証の場合はuserIdがnanoid形式のため、Supabaseから削除する必要はない
  if (isSupabaseConfigured() && isUUID(userId)) {
    const supabaseAdmin = getSupabaseAdmin();
    if (supabaseAdmin) {
      const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
      if (error) {
        console.error(
          `Supabase Auth からユーザー削除に失敗しました (userId: ${userId}):`,
          error
        );
        // DB からは削除済みなので、Supabase 側のエラーはログのみ
      }
    }
  }
}
