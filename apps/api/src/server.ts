/**
 * Smart Chef API - Server Entry Point
 */

import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { standardLimiter } from "./middleware/rateLimit.js";
import { logger } from "./utils/logger.js";

// Routes
import authRoutes from "./routes/authRoutes.js";
import fridgeRoutes from "./routes/fridgeRoutes.js";
import recipeRoutes from "./routes/recipeRoutes.js";
import scanRoutes from "./routes/scanRoutes.js";
import shoppingRoutes from "./routes/shoppingRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";
import usageRoutes from "./routes/usageRoutes.js";
import webhookRoutes from "./routes/webhookRoutes.js";

// Express アプリケーションの作成
const app = express();

// ============================================
// ミドルウェアの設定
// ============================================

// Render 等のリバースプロキシ経由では X-Forwarded-For が付くため trust proxy を有効化
// レート制限とゲスト識別は req.ip を使うため、実際のプロキシ段数に合わせる
app.set("trust proxy", 1);

// セキュリティヘッダー
app.use(helmet());

// CORS設定
app.use(
  cors({
    origin: env.cors.origin,
    credentials: true,
  })
);

// 標準レート制限（全APIに適用）
app.use(standardLimiter);

// リクエストログ
if (env.server.isDevelopment) {
  app.use(morgan("dev"));
}

// JSON パーサー（画像データ用に制限を拡大）
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// ============================================
// ルートの設定
// ============================================

// ヘルスチェック
app.get("/health", (_req, res) => {
  res.json({
    success: true,
    message: "Smart Chef API is running",
    timestamp: new Date().toISOString(),
    environment: env.server.nodeEnv,
    emailVerificationEnabled: env.email.verificationEnabled,
    emailVerificationConfigured:
      env.email.verificationEnabled &&
      !!(env.email.resendApiKey && env.email.from && env.email.verifyBaseUrl),
  });
});

// API ルート
app.use("/api/auth", authRoutes);
app.use("/api/usage", usageRoutes);
app.use("/api/webhooks", webhookRoutes);
app.use("/api/subscription", subscriptionRoutes);
app.use("/api/scan", scanRoutes);
app.use("/api/recipes", recipeRoutes);
app.use("/api/fridge", fridgeRoutes);
app.use("/api/shopping", shoppingRoutes);

// ============================================
// エラーハンドリング
// ============================================

// 404 ハンドラー
app.use(notFoundHandler);

// エラーハンドラー
app.use(errorHandler);

// ============================================
// サーバー起動
// ============================================

const PORT = env.server.port;

app.listen(PORT, "0.0.0.0", () => {
  logger.info(`🚀 Server is running on port ${PORT}`);
  logger.info(`📝 Environment: ${env.server.nodeEnv}`);
  logger.info(`🔗 Health check: http://localhost:${PORT}/health`);
  logger.info(`🌐 Network access: http://0.0.0.0:${PORT}`);
  if (env.email.verificationEnabled && (!env.email.resendApiKey || !env.email.from)) {
    logger.warn(
      "⚠️  Email verification sender is not fully configured (RESEND_API_KEY / EMAIL_FROM)"
    );
  }
});

// グレースフルシャットダウン
process.on("SIGTERM", () => {
  logger.info("SIGTERM signal received: closing HTTP server");
  process.exit(0);
});

process.on("SIGINT", () => {
  logger.info("SIGINT signal received: closing HTTP server");
  process.exit(0);
});

export default app;
