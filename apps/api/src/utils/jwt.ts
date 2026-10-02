/**
 * JWT Utility
 * - 自前 JWT（従来）と Supabase JWT の両方に対応
 * - Supabase JWT は JWKS（ES256/RS256）を優先、必要時のみ legacy HS256 を使用
 */

import jwt, {
  type Algorithm,
  type SignOptions,
  type VerifyOptions,
} from "jsonwebtoken";
import jwksClient from "jwks-rsa";
import { env } from "../config/env.js";
import { JWTPayload } from "../types/index.js";

/** Supabase が発行する JWT のペイロード（主要なクレーム） */
export interface SupabaseJWTPayload {
  sub: string;
  email?: string;
  role?: string;
  aud?: string | string[];
  iss?: string;
  user_metadata?: { full_name?: string; name?: string };
  app_metadata?: Record<string, unknown>;
  iat?: number;
  exp?: number;
}

/**
 * アクセストークンを生成
 */
export function generateAccessToken(payload: JWTPayload): string {
  const options: SignOptions = {
    expiresIn: env.jwt.expiresIn as SignOptions["expiresIn"],
  };
  return jwt.sign({ ...payload, tokenUse: "access" }, env.jwt.secret, options);
}

/**
 * リフレッシュトークンを生成
 */
export function generateRefreshToken(payload: JWTPayload): string {
  const options: SignOptions = {
    expiresIn: env.jwt.refreshExpiresIn as SignOptions["expiresIn"],
  };
  return jwt.sign({ ...payload, tokenUse: "refresh" }, env.jwt.secret, options);
}

/**
 * トークンを検証してペイロードを取得
 */
export function verifyToken(token: string): JWTPayload {
  try {
    const payload = jwt.verify(token, env.jwt.secret, {
      algorithms: ["HS256"],
    }) as JWTPayload;
    // 更新トークンと旧形式の用途不明な JWT は API 認証に使わせない。
    if (payload.tokenUse !== "access" || !payload.userId) {
      throw new Error("Invalid access token purpose");
    }
    return payload;
  } catch {
    throw new Error("無効なトークンです");
  }
}

/** Supabase JWT 検証結果（API 用 + User upsert 用の name） */
export interface SupabaseAuthPayload extends JWTPayload {
  name: string;
}

const SUPABASE_ASYMMETRIC_ALGORITHMS = new Set<Algorithm>(["ES256", "RS256"]);
let cachedSupabaseJwksClient: ReturnType<typeof jwksClient> | null = null;

function getSupabaseAuthIssuer(): string | null {
  const url = env.supabase?.url;
  if (!url) {
    return null;
  }
  return `${url.replace(/\/+$/, "")}/auth/v1`;
}

function getSupabaseJwksUri(): string | null {
  const issuer = getSupabaseAuthIssuer();
  if (!issuer) {
    console.error(
      "[JWT] Cannot build JWKS URI: SUPABASE_URL is not set in environment variables."
    );
    return null;
  }
  const jwksUri = `${issuer}/.well-known/jwks.json`;
  console.log(`[JWT] JWKS URI: ${jwksUri}`);
  return jwksUri;
}

function getSupabaseJwksClient(): ReturnType<typeof jwksClient> | null {
  const jwksUri = getSupabaseJwksUri();
  if (!jwksUri) {
    console.error(
      "[JWT] SUPABASE_URL is not set. Cannot verify ES256/RS256 tokens with JWKS."
    );
    return null;
  }

  if (!cachedSupabaseJwksClient) {
    cachedSupabaseJwksClient = jwksClient({
      jwksUri,
      cache: true,
      cacheMaxEntries: 5,
      cacheMaxAge: 10 * 60 * 1000,
      rateLimit: true,
      jwksRequestsPerMinute: 10,
      timeout: 5000,
    });
  }

  return cachedSupabaseJwksClient;
}

function decodeHeader(token: string): { alg?: string; kid?: string } | null {
  const decoded = jwt.decode(token, { complete: true });
  if (!decoded || typeof decoded !== "object" || !decoded.header) {
    return null;
  }

  const alg = typeof decoded.header.alg === "string" ? decoded.header.alg : undefined;
  const kid = typeof decoded.header.kid === "string" ? decoded.header.kid : undefined;

  return { alg, kid };
}

function toSupabaseAuthPayload(
  payload: SupabaseJWTPayload
): SupabaseAuthPayload | null {
  if (!payload.sub) {
    return null;
  }

  const name =
    payload.user_metadata?.full_name ??
    payload.user_metadata?.name ??
    payload.email ??
    "";

  return {
    userId: payload.sub,
    email: payload.email ?? "",
    name,
    iat: payload.iat,
    exp: payload.exp,
  };
}

function verifySupabaseWithLegacySecret(token: string): SupabaseJWTPayload | null {
  const secret = env.supabase?.jwtSecret;
  if (!secret || secret.length < 16) {
    return null;
  }

  try {
    const decodedSecret = Buffer.from(secret, "base64");
    return jwt.verify(token, decodedSecret, {
      algorithms: ["HS256"],
    }) as SupabaseJWTPayload;
  } catch (error) {
    console.error(
      "[JWT] Legacy Supabase HS256 verification failed:",
      error instanceof Error ? error.message : String(error)
    );
    return null;
  }
}

async function getSupabaseSigningPublicKey(kid: string): Promise<string | null> {
  const client = getSupabaseJwksClient();
  if (!client) {
    console.error(
      "[JWT] JWKS client not available. Check SUPABASE_URL environment variable."
    );
    return null;
  }

  try {
    const key = await client.getSigningKey(kid);
    return key.getPublicKey();
  } catch (error) {
    console.error(
      "[JWT] Failed to fetch Supabase JWKS signing key:",
      error instanceof Error ? error.message : String(error),
      `kid: ${kid}`
    );
    return null;
  }
}

async function verifySupabaseWithJwks(
  token: string,
  algorithm: Algorithm,
  kid: string
): Promise<SupabaseJWTPayload | null> {
  const publicKey = await getSupabaseSigningPublicKey(kid);
  if (!publicKey) {
    return null;
  }

  try {
    const verifyOptions: VerifyOptions = {
      algorithms: [algorithm],
    };

    const issuer = getSupabaseAuthIssuer();
    if (issuer) {
      verifyOptions.issuer = issuer;
    }

    return jwt.verify(token, publicKey, verifyOptions) as SupabaseJWTPayload;
  } catch (error) {
    console.error(
      `[JWT] Supabase JWKS verification failed (${algorithm}):`,
      error instanceof Error ? error.message : String(error),
      `kid: ${kid}`
    );
    return null;
  }
}

/**
 * Supabase が発行した JWT を検証し、API 用のペイロードに変換する。
 * - 新方式: JWKS（ES256/RS256）
 * - 旧方式: SUPABASE_JWT_SECRET（HS256）
 */
export async function verifySupabaseToken(
  token: string
): Promise<SupabaseAuthPayload | null> {
  const header = decodeHeader(token);
  if (!header?.alg) {
    console.error("[JWT] Supabase JWT header decode failed");
    return null;
  }

  let payload: SupabaseJWTPayload | null = null;

  if (SUPABASE_ASYMMETRIC_ALGORITHMS.has(header.alg as Algorithm)) {
    if (!header.kid) {
      console.error(
        `[JWT] Supabase ${header.alg} token missing kid (key ID). Cannot verify.`
      );
      return null;
    }
    console.log(
      `[JWT] Attempting to verify Supabase ${header.alg} token with JWKS (kid: ${header.kid})`
    );
    payload = await verifySupabaseWithJwks(
      token,
      header.alg as Algorithm,
      header.kid
    );
    if (!payload) {
      console.error(
        `[JWT] Failed to verify Supabase ${header.alg} token with JWKS. Check SUPABASE_URL.`
      );
    }
  } else if (header.alg === "HS256") {
    console.log("[JWT] Attempting to verify Supabase HS256 token with Legacy Secret");
    payload = verifySupabaseWithLegacySecret(token);
    if (!payload) {
      console.error(
        "[JWT] Failed to verify Supabase HS256 token with Legacy Secret. Check SUPABASE_JWT_SECRET."
      );
    }
  } else {
    console.error(
      `[JWT] Unsupported Supabase token algorithm: ${header.alg}. Only ES256, RS256, and HS256 are supported.`
    );
    return null;
  }

  if (!payload) {
    return null;
  }

  const authPayload = toSupabaseAuthPayload(payload);
  if (!authPayload) {
    console.error("[JWT] Supabase JWT payload missing sub (user ID)");
    return null;
  }

  return authPayload;
}
