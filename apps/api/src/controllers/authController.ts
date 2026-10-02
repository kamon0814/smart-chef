/**
 * Authentication Controller
 */

import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import * as authService from "../services/authService.js";
import { ApiResponse } from "../types/index.js";
import { requireUserId } from "../utils/request.js";

// バリデーションスキーマ
export const registerSchema = z.object({
  email: z.string().email("有効なメールアドレスを入力してください"),
  password: z.string().min(8, "パスワードは8文字以上である必要があります"),
  name: z.string().min(1, "名前を入力してください"),
});

export const loginSchema = z.object({
  email: z.string().email("有効なメールアドレスを入力してください"),
  password: z.string().min(1, "パスワードを入力してください"),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "リフレッシュトークンが必要です"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("有効なメールアドレスを入力してください"),
});

export const resendVerificationSchema = z.object({
  email: z.string().email("有効なメールアドレスを入力してください"),
});

/**
 * ユーザー登録
 * POST /api/auth/register
 */
export async function register(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await authService.register(req.body);

    const response: ApiResponse = {
      success: true,
      data: {
        email: result.email,
        requiresEmailVerification: result.requiresEmailVerification,
        emailSent: result.emailSent,
      },
      message: result.emailSent
        ? "ユーザー登録が完了しました。確認メールをご確認ください。"
        : "ユーザー登録が完了しました。確認メールの送信に失敗したため、ログイン画面から再送してください。",
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * ログイン
 * POST /api/auth/login
 */
export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.login(req.body);

    const response: ApiResponse = {
      success: true,
      data: {
        user: result.user,
        tokens: result.tokens,
      },
      message: "ログインしました",
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * トークンリフレッシュ
 * POST /api/auth/refresh
 */
export async function refreshToken(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { refreshToken } = req.body;
    const tokens = await authService.refreshAccessToken(refreshToken);

    const response: ApiResponse = {
      success: true,
      data: tokens,
      message: "トークンを更新しました",
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * ログアウト
 * POST /api/auth/logout
 */
export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const { refreshToken } = req.body;
    await authService.logout(refreshToken);

    const response: ApiResponse = {
      success: true,
      message: "ログアウトしました",
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * パスワードリセット依頼
 * POST /api/auth/forgot-password
 *
 * セキュリティ上、存在しないメールアドレスでも常に成功を返す。
 */
export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { email } = req.body;
    await authService.requestPasswordReset(email);

    const response: ApiResponse = {
      success: true,
      message:
        "パスワードリセットメールを送信しました（登録済みメールアドレスの場合）",
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * メール確認
 * GET /api/auth/verify-email?token=...
 */
export async function verifyEmail(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const token = typeof req.query.token === "string" ? req.query.token : "";
    const result = await authService.verifyEmail(token);

    if (!result.ok) {
      const message =
        result.reason === "expired"
          ? "確認リンクの有効期限が切れています。アプリから確認メールを再送してください。"
          : "確認リンクが無効です。アプリから確認メールを再送してください。";
      res
        .status(400)
        .type("html")
        .send(renderVerificationResultHtml(false, message));
      return;
    }

    const message = result.alreadyVerified
      ? "このメールアドレスはすでに確認済みです。"
      : "メールアドレス確認が完了しました。";
    res.status(200).type("html").send(renderVerificationResultHtml(true, message));
  } catch (error) {
    next(error);
  }
}

/**
 * 確認メール再送
 * POST /api/auth/resend-verification
 */
export async function resendVerification(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { email } = req.body;
    await authService.resendEmailVerification(email);

    const response: ApiResponse = {
      success: true,
      message: "確認メールを送信しました（対象アカウントが存在する場合）",
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * 現在のユーザー情報を取得
 * GET /api/auth/me
 */
export async function getCurrentUser(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const userId = requireUserId(req);
    const user = await authService.getCurrentUser(userId);

    const response: ApiResponse = {
      success: true,
      data: user,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * アカウント削除
 * DELETE /api/auth/account
 */
export async function deleteAccount(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const userId = requireUserId(req);
    await authService.deleteAccount(userId);

    const response: ApiResponse = {
      success: true,
      message: "アカウントを削除しました",
    };

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
}

function renderVerificationResultHtml(success: boolean, message: string): string {
  const deepLink = new URL(env.email.appLoginDeepLink);
  deepLink.searchParams.set("emailVerified", success ? "1" : "0");
  const deepLinkUrl = deepLink.toString();
  const escapedDeepLinkUrl = escapeHtml(deepLinkUrl);
  const title = success ? "確認完了" : "確認エラー";
  const buttonLabel = "アプリを開く";
  const icon = success ? "✅" : "⚠️";

  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <meta http-equiv="refresh" content="1;url=${escapedDeepLinkUrl}" />
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f5f7f6; color: #111814; margin: 0; padding: 24px;">
  <div style="max-width: 520px; margin: 0 auto; background: #fff; border-radius: 12px; padding: 24px; box-shadow: 0 8px 24px rgba(0,0,0,0.08);">
    <div style="font-size: 28px; margin-bottom: 8px;">${icon}</div>
    <h1 style="margin: 0 0 12px; font-size: 24px;">${title}</h1>
    <p style="margin: 0 0 20px; line-height: 1.6;">${message}</p>
    <a href="${escapedDeepLinkUrl}" style="display:inline-block; background:#2bee7c; color:#111814; text-decoration:none; font-weight:700; padding:12px 20px; border-radius:8px;">${buttonLabel}</a>
    <p style="margin: 16px 0 0; color:#5f6d66; font-size: 14px;">自動で開かない場合はボタンを押してください。</p>
  </div>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
