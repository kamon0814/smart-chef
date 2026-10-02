/**
 * OAuth Service
 */

import { randomBytes } from "node:crypto";
import prisma from "../config/database.js";
import { UnauthorizedError, ValidationError } from "../utils/errors.js";
import type { AuthTokens, User } from "../types/index.js";
import { generateAccessToken, generateRefreshToken } from "../utils/jwt.js";
import { hashPassword } from "../utils/password.js";

/**
 * OAuth経由でユーザー認証し、トークンを発行
 */
export async function authenticateOAuthUser(user: User): Promise<AuthTokens> {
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
  expiresAt.setDate(expiresAt.getDate() + 30); // 30日後

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt,
    },
  });

  return {
    accessToken,
    refreshToken,
  };
}

/**
 * GoogleIDでユーザーを検索
 */
export async function findUserByGoogleId(
  googleId: string
): Promise<User | null> {
  const user = await prisma.user.findUnique({
    where: { googleId },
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

  return user as User | null;
}

/**
 * AppleIDでユーザーを検索
 */
export async function findUserByAppleId(appleId: string): Promise<User | null> {
  const user = await prisma.user.findUnique({
    where: { appleId },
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

  return user as User | null;
}

/**
 * Google IDでユーザーを検索または作成
 */
export async function findOrCreateUserByGoogle(
  googleId: string,
  email: string,
  name: string,
  avatar?: string | null
): Promise<User> {
  let user = await findUserByGoogleId(googleId);
  if (user) {
    return user;
  }
  const existingByEmail = await prisma.user.findUnique({
    where: { email },
  });
  if (existingByEmail) {
    // メール一致だけでは別の認証方式のアカウントを連携しない。
    throw new ValidationError(
      "既存アカウントがあります。登録済みの方法でログインしてください"
    );
  }
  const randomPassword = await hashPassword(
    randomBytes(32).toString("hex")
  );
  // PostgreSQLの場合、idを明示的に生成する必要がある場合があるため、nanoidを使用
  const { nanoid } = await import("nanoid");
  const created = await prisma.user.create({
    data: {
      id: nanoid(),
      email,
      name: name || email.split("@")[0],
      password: randomPassword,
      googleId,
      avatar: avatar || null,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    },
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
  return created as User;
}

/**
 * Apple IDでユーザーを検索または作成
 */
export async function findOrCreateUserByApple(
  appleId: string,
  email?: string,
  name?: string
): Promise<User> {
  let user = await findUserByAppleId(appleId);
  if (user) return user;
  if (!email) {
    throw new UnauthorizedError("Apple 認証でメールアドレスを確認できませんでした");
  }
  const safeEmail = email;
  const existingByEmail = await prisma.user.findUnique({
    where: { email: safeEmail },
  });
  if (existingByEmail) {
    // メール一致だけでは別の認証方式のアカウントを連携しない。
    throw new ValidationError(
      "既存アカウントがあります。登録済みの方法でログインしてください"
    );
  }
  const randomPassword = await hashPassword(
    randomBytes(32).toString("hex")
  );
  // 名前が提供されない場合、メールアドレスのローカル部分を使用
  // PostgreSQLの場合、idを明示的に生成する必要がある場合があるため、nanoidを使用
  const { nanoid } = await import("nanoid");
  const created = await prisma.user.create({
    data: {
      id: nanoid(),
      email: safeEmail,
      name: name || safeEmail.split("@")[0],
      password: randomPassword,
      appleId,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    },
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
  return created as User;
}
