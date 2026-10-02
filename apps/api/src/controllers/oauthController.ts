/**
 * OAuth Controller
 */

import { NextFunction, Request, Response } from "express";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import jwksClient from "jwks-rsa";
import { env } from "../config/env.js";
import * as oauthService from "../services/oauthService.js";
import { ApiResponse, User } from "../types/index.js";

/**
 * Google OAuth コールバック
 * GET /api/auth/google/callback
 */
export async function googleCallback(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.user) {
      throw new Error("認証に失敗しました");
    }

    const user = req.user as User;
    const tokens = await oauthService.authenticateOAuthUser(user);

    // モバイルアプリの場合：ディープリンクでトークンを返す
    // Webの場合：クライアントページにリダイレクト
    if (env.server.isDevelopment) {
      // 開発環境：JSONで返す
      const response: ApiResponse = {
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            avatar: user.avatar,
          },
          tokens,
        },
        message: "Google認証が完了しました",
      };
      res.json(response);
    } else {
      // 本番環境：ディープリンクまたはリダイレクト
      const deepLink = `smartchef://auth/callback?token=${tokens.accessToken}&refreshToken=${tokens.refreshToken}`;
      res.redirect(deepLink);
    }
  } catch (error) {
    next(error);
  }
}

/**
 * Google OAuth エラーハンドラ
 */
export function googleError(
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const response: ApiResponse = {
    success: false,
    error: "Google認証に失敗しました",
  };
  res.status(401).json(response);
}

/**
 * Apple Sign In コールバック
 * POST /api/auth/apple/callback
 */
export async function appleCallback(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.user) {
      throw new Error("認証に失敗しました");
    }

    const user = req.user as User;
    const tokens = await oauthService.authenticateOAuthUser(user);

    if (env.server.isDevelopment) {
      // 開発環境：JSONで返す
      const response: ApiResponse = {
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            avatar: user.avatar,
          },
          tokens,
        },
        message: "Apple認証が完了しました",
      };
      res.json(response);
    } else {
      // 本番環境：ディープリンクまたはリダイレクト
      const deepLink = `smartchef://auth/callback?token=${tokens.accessToken}&refreshToken=${tokens.refreshToken}`;
      res.redirect(deepLink);
    }
  } catch (error) {
    next(error);
  }
}

/**
 * Apple Sign In エラーハンドラ
 */
export function appleError(
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const response: ApiResponse = {
    success: false,
    error: "Apple認証に失敗しました",
  };
  res.status(401).json(response);
}

// ============================================
// モバイル用: IDトークン検証
// ============================================

/**
 * Google IDトークン検証（モバイルアプリ用）
 * POST /api/auth/google/verify
 * Body: { idToken: string }
 */
export async function googleVerify(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { idToken } = req.body as { idToken?: string };
    if (!idToken || typeof idToken !== "string") {
      res.status(400).json({
        success: false,
        error: "idTokenが必要です",
      });
      return;
    }
    const clientId = env.oauth.google.clientId;
    if (!clientId) {
      res.status(503).json({
        success: false,
        error: "Google認証が設定されていません",
      });
      return;
    }
    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({
      idToken,
      audience: clientId,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || payload.email_verified !== true) {
      res.status(401).json({
        success: false,
        error: "無効なトークンです",
      });
      return;
    }
    const googleId = payload.sub;
    const email = payload.email || `${googleId}@google.user`;
    const name = payload.name || payload.email?.split("@")[0] || "User";
    const avatar = payload.picture || null;

    const user = await oauthService.findOrCreateUserByGoogle(
      googleId,
      email,
      name,
      avatar
    );
    const tokens = await oauthService.authenticateOAuthUser(user);

    const apiResponse: ApiResponse = {
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatar: user.avatar,
        },
        tokens,
      },
      message: "Google認証が完了しました",
    };
    res.json(apiResponse);
  } catch (error) {
    next(error);
  }
}

const appleJwksClient = jwksClient({
  jwksUri: "https://appleid.apple.com/auth/keys",
  timeout: 30000,
});

/**
 * Apple Identity トークン検証（モバイルアプリ用）
 * POST /api/auth/apple/verify
 * Body: { identityToken: string, email?: string, fullName?: { givenName?: string, familyName?: string } }
 */
export async function appleVerify(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const {
      identityToken,
      fullName,
    } = req.body as {
      identityToken?: string;
      fullName?: { givenName?: string; familyName?: string };
    };
    if (!identityToken || typeof identityToken !== "string") {
      res.status(400).json({
        success: false,
        error: "identityTokenが必要です",
      });
      return;
    }
    const clientId = env.oauth.apple.clientId;
    if (!clientId) {
      res.status(503).json({
        success: false,
        error: "Apple認証が設定されていません",
      });
      return;
    }

    const decoded = jwt.decode(identityToken, { complete: true }) as {
      header: { kid: string };
      payload: { sub: string; email?: string };
    } | null;
    if (!decoded?.header?.kid || !decoded?.payload?.sub) {
      res.status(401).json({
        success: false,
        error: "無効なトークンです",
      });
      return;
    }

    const key = await appleJwksClient.getSigningKey(decoded.header.kid);
    const publicKey = key.getPublicKey();
    // iOS Native App: Bundle ID (com.smartchef.ai)
    // Web: Service ID (com.smartchef.ai.sid)
    // 両方を許可する
    const allowedAudiences = [clientId, "com.smartchef.ai"] as [
      string,
      string,
    ];
    const verified = jwt.verify(identityToken, publicKey, {
      algorithms: ["RS256"],
      issuer: "https://appleid.apple.com",
      audience: allowedAudiences,
    }) as { sub: string; email?: string };
    const appleId = verified.sub;
    // 再ログイン時に Apple が email を返さないことがある。既存 ID は sub だけで検索する。
    // 新規作成には署名済みトークンの email が必要で、本文の値は信用しない。
    const email = verified.email;
    const name =
      fullName?.givenName || fullName?.familyName
        ? [fullName.givenName, fullName.familyName].filter(Boolean).join(" ")
        : undefined;

    const user = await oauthService.findOrCreateUserByApple(
      appleId,
      email,
      name || undefined
    );
    const tokens = await oauthService.authenticateOAuthUser(user);

    const apiResponse: ApiResponse = {
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatar: user.avatar,
        },
        tokens,
      },
      message: "Apple認証が完了しました",
    };
    res.json(apiResponse);
  } catch (error) {
    next(error);
  }
}
