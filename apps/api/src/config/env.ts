/**
 * Environment Configuration
 */

import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

// 環境変数のバリデーションスキーマ
const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().url(),

  // Server
  PORT: z.string().default("3000"),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  // JWT
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default("7d"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("30d"),

  // OpenAI
  OPENAI_API_KEY: z.string().startsWith("sk-"),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),

  // CORS
  CORS_ORIGIN: z.string().default("http://localhost:8081"),

  // File Upload
  MAX_FILE_SIZE: z.string().default("10485760"), // 10MB
  UPLOAD_DIR: z.string().default("./uploads"),

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: z.string().default("3600000"), // 1時間
  RATE_LIMIT_MAX_REQUESTS: z.string().default("500"),
  AI_RATE_LIMIT_WINDOW_MS: z.string().default("3600000"), // 1時間
  AI_RATE_LIMIT_MAX_REQUESTS: z.string().default("500"),

  // RevenueCat
  REVENUECAT_API_KEY: z.string().optional(),
  REVENUECAT_API_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  REVENUECAT_WEBHOOK_SECRET: z.string().optional(),

  // Google OAuth
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z.string().optional(),

  // Apple Sign In
  APPLE_CLIENT_ID: z.string().optional(),
  APPLE_TEAM_ID: z.string().optional(),
  APPLE_KEY_ID: z.string().optional(),
  APPLE_PRIVATE_KEY_PATH: z.string().optional(),
  APPLE_CALLBACK_URL: z.string().optional(),
  APPLE_CLIENT_SECRET: z.string().optional(),

  // 開発用: このメールアドレスでログインしたアカウントはスキャン・レシピ回数無制限（カンマ区切り複数可）
  DEV_UNLIMITED_EMAILS: z.string().optional(),

  // Supabase: JWT 検証用、Admin API用（設定時は Supabase Auth を信頼する）
  SUPABASE_JWT_SECRET: z.string().optional(),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_KEY: z.string().optional(),

  // Email Verification
  EMAIL_VERIFICATION_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_VERIFY_BASE_URL: z.string().url().optional(),
  APP_LOGIN_DEEP_LINK: z.string().default("smartchefai://login"),
  EMAIL_VERIFICATION_EXPIRES_HOURS: z.coerce.number().int().positive().default(24),
});

// 環境変数の検証
const parseResult = envSchema.safeParse(process.env);

if (!parseResult.success) {
  console.error("❌ 環境変数の設定が不正です:");
  console.error(parseResult.error.format());
  process.exit(1);
}

const emailVerificationEnabled = parseResult.data.EMAIL_VERIFICATION_ENABLED;

if (parseResult.data.NODE_ENV === "production" && emailVerificationEnabled) {
  const missingKeys: string[] = [];
  if (!parseResult.data.RESEND_API_KEY) {
    missingKeys.push("RESEND_API_KEY");
  }
  if (!parseResult.data.EMAIL_FROM) {
    missingKeys.push("EMAIL_FROM");
  }
  if (!parseResult.data.EMAIL_VERIFY_BASE_URL) {
    missingKeys.push("EMAIL_VERIFY_BASE_URL");
  }

  if (missingKeys.length > 0) {
    console.error(
      "❌ production ではメール確認設定が必須です。未設定:",
      missingKeys.join(", ")
    );
    process.exit(1);
  }

  if (parseResult.data.EMAIL_VERIFY_BASE_URL) {
    const verifyUrl = new URL(parseResult.data.EMAIL_VERIFY_BASE_URL);
    const host = verifyUrl.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") {
      console.error(
        "❌ production では EMAIL_VERIFY_BASE_URL に localhost は使用できません"
      );
      process.exit(1);
    }
  }
}

export const env = {
  // Database
  database: {
    url: parseResult.data.DATABASE_URL,
  },

  // Server
  server: {
    port: parseInt(parseResult.data.PORT),
    nodeEnv: parseResult.data.NODE_ENV,
    isDevelopment: parseResult.data.NODE_ENV === "development",
    isProduction: parseResult.data.NODE_ENV === "production",
    isTest: parseResult.data.NODE_ENV === "test",
  },

  // JWT
  jwt: {
    secret: parseResult.data.JWT_SECRET,
    expiresIn: parseResult.data.JWT_EXPIRES_IN,
    refreshExpiresIn: parseResult.data.JWT_REFRESH_EXPIRES_IN,
  },

  // OpenAI
  openai: {
    apiKey: parseResult.data.OPENAI_API_KEY,
    model: parseResult.data.OPENAI_MODEL,
  },

  // CORS
  cors: {
    origin: parseResult.data.CORS_ORIGIN.split(","),
  },

  // File Upload
  upload: {
    maxFileSize: parseInt(parseResult.data.MAX_FILE_SIZE),
    uploadDir: parseResult.data.UPLOAD_DIR,
  },

  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(parseResult.data.RATE_LIMIT_WINDOW_MS),
    maxRequests: parseInt(parseResult.data.RATE_LIMIT_MAX_REQUESTS),
  },
  aiRateLimit: {
    windowMs: parseInt(parseResult.data.AI_RATE_LIMIT_WINDOW_MS),
    maxRequests: parseInt(parseResult.data.AI_RATE_LIMIT_MAX_REQUESTS),
  },

  // OAuth
  oauth: {
    google: {
      clientId: parseResult.data.GOOGLE_CLIENT_ID || "",
      clientSecret: parseResult.data.GOOGLE_CLIENT_SECRET || "",
      callbackUrl:
        parseResult.data.GOOGLE_CALLBACK_URL ||
        "http://localhost:3000/api/auth/google/callback",
    },
    apple: {
      clientId: parseResult.data.APPLE_CLIENT_ID || "",
      teamId: parseResult.data.APPLE_TEAM_ID || "",
      keyId: parseResult.data.APPLE_KEY_ID || "",
      privateKeyPath: parseResult.data.APPLE_PRIVATE_KEY_PATH || "",
      clientSecret: parseResult.data.APPLE_CLIENT_SECRET || "",
      callbackUrl:
        parseResult.data.APPLE_CALLBACK_URL ||
        "http://localhost:3000/api/auth/apple/callback",
    },
  },

  // 開発用無制限アカウント（メールアドレスリスト、空の場合は無効）
  devUnlimitedEmails: (parseResult.data.DEV_UNLIMITED_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),

  // Supabase
  supabase: {
    jwtSecret: parseResult.data.SUPABASE_JWT_SECRET ?? "",
    url: parseResult.data.SUPABASE_URL ?? "",
    anonKey: parseResult.data.SUPABASE_ANON_KEY ?? "",
    serviceKey: parseResult.data.SUPABASE_SERVICE_KEY ?? "",
  },
  revenuecat: {
    apiKey: parseResult.data.REVENUECAT_API_KEY ?? "",
    apiTimeoutMs: parseResult.data.REVENUECAT_API_TIMEOUT_MS,
    webhookSecret: parseResult.data.REVENUECAT_WEBHOOK_SECRET ?? "",
  },
  email: {
    verificationEnabled: parseResult.data.EMAIL_VERIFICATION_ENABLED,
    resendApiKey: parseResult.data.RESEND_API_KEY ?? "",
    from: parseResult.data.EMAIL_FROM ?? "",
    verifyBaseUrl:
      parseResult.data.EMAIL_VERIFY_BASE_URL ??
      `http://localhost:${parseInt(parseResult.data.PORT, 10)}/api/auth/verify-email`,
    appLoginDeepLink: parseResult.data.APP_LOGIN_DEEP_LINK,
    verificationExpiresHours: parseResult.data.EMAIL_VERIFICATION_EXPIRES_HOURS,
  },
} as const;

export default env;
