/**
 * Authentication Routes
 */

import express from "express";
import * as authController from "../controllers/authController.js";
import * as oauthController from "../controllers/oauthController.js";
import { authenticate } from "../middleware/auth.js";
import {
  authLimiter,
  deleteLimiter,
  oauthLimiter,
} from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validation.js";

const router = express.Router();

// POST /api/auth/register - ユーザー登録
router.post(
  "/register",
  authLimiter,
  validateBody(authController.registerSchema),
  authController.register
);

// GET /api/auth/verify-email?token=... - メール確認
router.get("/verify-email", authController.verifyEmail);

// POST /api/auth/resend-verification - 確認メール再送
router.post(
  "/resend-verification",
  authLimiter,
  validateBody(authController.resendVerificationSchema),
  authController.resendVerification
);

// POST /api/auth/login - ログイン
router.post(
  "/login",
  authLimiter,
  validateBody(authController.loginSchema),
  authController.login
);

// POST /api/auth/forgot-password - パスワードリセットメール送信
router.post(
  "/forgot-password",
  authLimiter,
  validateBody(authController.forgotPasswordSchema),
  authController.forgotPassword
);

// POST /api/auth/refresh - トークンリフレッシュ
router.post(
  "/refresh",
  validateBody(authController.refreshTokenSchema),
  authController.refreshToken
);

// POST /api/auth/logout - ログアウト
router.post(
  "/logout",
  validateBody(authController.refreshTokenSchema),
  authController.logout
);

// GET /api/auth/me - 現在のユーザー情報取得（認証必須）
router.get("/me", authenticate, authController.getCurrentUser);

// DELETE /api/auth/account - アカウント削除（認証必須）
router.delete(
  "/account",
  deleteLimiter,
  authenticate,
  authController.deleteAccount
);

// ============================================
// OAuth 2.0 Routes
// ============================================

// アプリで使われていない旧ブラウザ認証は、URL へのトークン露出を防ぐため停止。
router.all(
  [
    "/google", "/google/callback", "/google/error",
    "/apple", "/apple/callback", "/apple/error",
  ],
  oauthController.rejectBrowserOAuth
);

// モバイル用: IDトークン検証
router.post("/google/verify", oauthLimiter, oauthController.googleVerify);

// モバイル用: Identity トークン検証
router.post("/apple/verify", oauthLimiter, oauthController.appleVerify);

export default router;
