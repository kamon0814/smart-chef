/**
 * Rate Limiting Middleware
 * ブルートフォース攻撃やAPI乱用を防止
 */

import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { guestIdentity } from "./guestIdentity.js";

/**
 * 標準のAPIレート制限
 * 1時間で500リクエストまで（環境変数で設定可能）
 */
export const standardLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.maxRequests,
  message: {
    success: false,
    error:
      "リクエスト回数が上限に達しました。しばらく待ってから再試行してください。",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * 認証エンドポイント用の厳格なレート制限
 * 15分間で20回まで（ブルートフォース攻撃対策）
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分
  max: 20,
  message: {
    success: false,
    error: "ログイン試行回数が上限に達しました。15分後に再試行してください。",
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Default keyGenerator uses Express's trusted-proxy IP and IPv6 subnet handling.
});

/**
 * OAuth検証エンドポイント用のレート制限
 * 15分間で30回まで
 */
export const oauthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分
  max: 30,
  message: {
    success: false,
    error: "認証試行回数が上限に達しました。15分後に再試行してください。",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * AIエンドポイント用のレート制限（スキャン、レシピ生成）
 * 短時間の連続呼び出しを制限する。日次の無料枠は usageService で別途判定。
 */
export const aiLimiter = rateLimit({
  windowMs: env.aiRateLimit.windowMs,
  max: env.aiRateLimit.maxRequests,
  message: {
    success: false,
    error: "AI機能の利用回数が上限に達しました。1時間後に再試行してください。",
  },
  standardHeaders: true,
  legacyHeaders: false,
  // ログインユーザーは userId ベース、ゲストは IP ベース
  keyGenerator: (req) => req.usageIdentifier ?? guestIdentity(req),
});

/**
 * アカウント削除用の厳格なレート制限
 * 1時間で3回まで
 */
export const deleteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1時間
  max: 3,
  message: {
    success: false,
    error:
      "アカウント削除の試行回数が上限に達しました。1時間後に再試行してください。",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
