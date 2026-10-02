/**
 * Authentication Middleware
 * - Supabase JWT を優先して検証（JWKS/legacy secret 設定時）
 * - 従来の自前 JWT にも対応
 */

import { NextFunction, Request, Response } from "express";
import prisma from "../config/database.js";
import { env } from "../config/env.js";
import { UnauthorizedError } from "../utils/errors.js";
import { verifySupabaseToken, verifyToken } from "../utils/jwt.js";
import { guestIdentity } from "./guestIdentity.js";

/** Supabase 由来ユーザーを DB に upsert（id = auth.users.id） */
async function ensureSupabaseUser(
  userId: string,
  email: string,
  name: string
): Promise<void> {
  const placeholderPassword = "[SUPABASE]";
  await prisma.user.upsert({
    where: { id: userId },
    create: {
      id: userId,
      email: email || `${userId}@supabase.local`,
      name: name || "User",
      password: placeholderPassword,
    },
    update: {
      email: email || undefined,
      name: name || undefined,
    },
  });
}

const ENSURE_SUPABASE_USER_TTL_MS = 5 * 60 * 1000; // 5 minutes
const ensuredSupabaseUserAt = new Map<string, number>();
const ensuringSupabaseUser = new Map<string, Promise<void>>();

function pruneEnsuredSupabaseUserCache(now: number) {
  // Prevent unbounded growth in long-lived processes.
  if (ensuredSupabaseUserAt.size <= 5000) {
    return;
  }

  for (const [userId, ts] of ensuredSupabaseUserAt) {
    if (now - ts > ENSURE_SUPABASE_USER_TTL_MS) {
      ensuredSupabaseUserAt.delete(userId);
    }

    if (ensuredSupabaseUserAt.size <= 5000) {
      break;
    }
  }
}

async function ensureSupabaseUserCached(
  userId: string,
  email: string,
  name: string
): Promise<void> {
  const now = Date.now();
  const last = ensuredSupabaseUserAt.get(userId);
  if (last && now - last < ENSURE_SUPABASE_USER_TTL_MS) {
    return;
  }

  const inFlight = ensuringSupabaseUser.get(userId);
  if (inFlight) {
    await inFlight;
    return;
  }

  const promise = (async () => {
    await ensureSupabaseUser(userId, email, name);
    ensuredSupabaseUserAt.set(userId, Date.now());
    pruneEnsuredSupabaseUserCache(Date.now());
  })().finally(() => {
    ensuringSupabaseUser.delete(userId);
  });

  ensuringSupabaseUser.set(userId, promise);
  await promise;
}

const ENTITLEMENT_CACHE_TTL_MS = 60 * 1000;
const entitlementCache = new Map<string, { isPremium: boolean; cachedAt: number }>();

function getCachedEntitlement(userId: string): boolean | null {
  const hit = entitlementCache.get(userId);
  if (!hit) {
    return null;
  }
  if (Date.now() - hit.cachedAt > ENTITLEMENT_CACHE_TTL_MS) {
    entitlementCache.delete(userId);
    return null;
  }
  return hit.isPremium;
}

function setCachedEntitlement(userId: string, isPremium: boolean) {
  entitlementCache.set(userId, { isPremium, cachedAt: Date.now() });

  // Crude backstop for long-lived processes.
  if (entitlementCache.size > 10000) {
    entitlementCache.clear();
  }
}

/** DEV_MODE 用ダミーユーザーを DB に upsert */
async function ensureDevUser(): Promise<void> {
  const placeholderPassword = "[DEV_MODE]";
  await prisma.user.upsert({
    where: { id: "dev-user-1" },
    create: {
      id: "dev-user-1",
      email: "dev@example.com",
      name: "Dev User",
      password: placeholderPassword,
    },
    update: {
      email: "dev@example.com",
      name: "Dev User",
    },
  });
}

// Request型を拡張してuser・利用制限用プロパティを追加
declare global {
  namespace Express {
    interface User {
      userId?: string;
      email?: string;
      id?: string;
      name?: string;
      avatar?: string;
    }

    interface Request {
      authToken?: string;
      authProvider?: "supabase" | "legacy" | "dev";
      /** 回数制限用: userId または "guest:IP" */
      usageIdentifier?: string;
      /** 有料ユーザーなら true（現状は未実装のため false） */
      usageIsPaid?: boolean;
    }
  }
}

/**
 * JWT認証ミドルウェア
 * 1. Supabase JWT を優先検証（JWKS/legacy secret 設定時）、User を upsert
 * 2. 従来の自前 JWT を検証
 * 3. DEV_MODE でトークンがない場合のみダミーユーザーを使用
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  if (process.env.NODE_ENV !== "production") {
    console.log(
      `[Auth] Request received: ${req.method} ${req.path}`,
      "Authorization:",
      req.headers.authorization ? "present" : "missing"
    );
  }
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7);

      // Supabase JWT を優先して検証
      const supabasePayload = await verifySupabaseToken(token);
      if (supabasePayload) {
        if (process.env.NODE_ENV !== "production") {
          console.log(
            "[Auth] Supabase JWT authenticated:",
            supabasePayload.userId
          );
        }
        req.user = {
          userId: supabasePayload.userId,
          email: supabasePayload.email,
        };
        req.authToken = token;
        req.authProvider = "supabase";
        await ensureSupabaseUserCached(
          supabasePayload.userId,
          supabasePayload.email,
          supabasePayload.name
        );
        return next();
      }

      // 従来の自前 JWT を検証
      try {
        const payload = verifyToken(token);
        if (payload.userId) {
          if (process.env.NODE_ENV !== "production") {
            console.log("[Auth] Legacy JWT authenticated:", payload.userId);
          }
          req.user = payload;
          req.authToken = token;
          req.authProvider = "legacy";
          return next();
        }
      } catch (error) {
        // 自前 JWT の検証失敗
        if (process.env.NODE_ENV !== "production") {
          console.log("[Auth] Legacy JWT verification failed");
        }
      }

      if (process.env.NODE_ENV !== "production") {
        console.log("[Auth] Both Supabase and Legacy JWT verification failed");
      }
      next(new UnauthorizedError("無効な認証トークンです"));
      return;
    }

    // DEV_MODEは開発環境でのみ有効（本番環境では完全に無視）
    if (
      process.env.NODE_ENV !== "production" &&
      process.env.DEV_MODE === "true"
    ) {
      await ensureDevUser();
      req.user = {
        userId: "dev-user-1",
        email: "dev@example.com",
      };
      req.authProvider = "dev";
      return next();
    }

    next(new UnauthorizedError("認証トークンが提供されていません"));
  } catch (error) {
    // DB エラーなどを 401 に変換しない（クライアントがトークンを捨ててしまうため）
    next(error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * オプショナルな認証ミドルウェア
 * トークンがあれば Supabase / 自前 JWT を検証するが、なくてもエラーにしない
 */
export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7);

      const supabasePayload = await verifySupabaseToken(token);
      if (supabasePayload) {
        req.user = {
          userId: supabasePayload.userId,
          email: supabasePayload.email,
        };
        req.authToken = token;
        req.authProvider = "supabase";
        await ensureSupabaseUserCached(
          supabasePayload.userId,
          supabasePayload.email,
          supabasePayload.name
        );
      } else {
        try {
          const payload = verifyToken(token);
          if (payload.userId) {
            req.user = payload;
            req.authToken = token;
            req.authProvider = "legacy";
          }
        } catch {
          // 無視
        }
      }
    }

    // DEV_MODEは開発環境でのみ有効（本番環境では完全に無視）
    if (
      !req.user &&
      process.env.NODE_ENV !== "production" &&
      process.env.DEV_MODE === "true"
    ) {
      await ensureDevUser();
      req.user = {
        userId: "dev-user-1",
        email: "dev@example.com",
      };
      req.authProvider = "dev";
    }

    next();
  } catch {
    next();
  }
}

/**
 * 回数制限用の識別子をリクエストに付与する
 * optionalAuthenticate の後に実行すること。
 * DEV_UNLIMITED_EMAILS に含まれるメールでログインしたユーザーは無制限（usageIsPaid 相当）。
 */
export async function attachUsageIdentity(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  try {
    if (req.user?.userId) {
      req.usageIdentifier = req.user.userId;
      // メールアドレスは入力形式を保持（trimのみ）
      let email = (req.user.email ?? "").toString().trim();
      // JWT に email がない場合（古いトークン等）は DB から取得
      if (!email) {
        const user = await prisma.user.findUnique({
          where: { id: req.user.userId },
          select: { email: true },
        });
        email = (user?.email ?? "").trim();
      }
      // DEV_UNLIMITED_EMAILSの比較は大文字小文字を区別しない
      const emailLower = email.toLowerCase();
      const isDevUnlimited =
        env.devUnlimitedEmails.length > 0 &&
        env.devUnlimitedEmails.includes(emailLower);

      // RevenueCat entitlement (server-side)
      let isPremium = false;

      // Unlimited dev accounts should not hit the DB.
      if (!isDevUnlimited) {
        const cachedPremium = getCachedEntitlement(req.user.userId);
        if (cachedPremium !== null) {
          isPremium = cachedPremium;
        } else {
          try {
            const entitlement = await prisma.userEntitlement.findUnique({
              where: { userId: req.user.userId },
              select: { isActive: true, expiresAt: true },
            });
            if (entitlement?.isActive) {
              if (!entitlement.expiresAt) {
                isPremium = true;
              } else {
                isPremium = entitlement.expiresAt.getTime() > Date.now();
              }
            }
            setCachedEntitlement(req.user.userId, isPremium);
          } catch (e) {
            console.error("[Usage] entitlement lookup failed:", e);
          }
        }
      }

      req.usageIsPaid = isDevUnlimited || isPremium;
      if (
        process.env.NODE_ENV !== "production" &&
        env.devUnlimitedEmails.length > 0
      ) {
        console.log(
          `[Usage] userId=${req.user.userId} email=${
            email || "(none)"
          } isDevUnlimited=${isDevUnlimited} isPremium=${req.usageIsPaid}`
        );
      }
    } else {
      req.usageIdentifier = guestIdentity(req);
      req.usageIsPaid = false;
    }
  } catch (e) {
    console.error("[Usage] attachUsageIdentity error:", e);
  }
  next();
}
