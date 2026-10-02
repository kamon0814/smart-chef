/**
 * Error Handler Middleware
 */

import { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { ApiResponse } from "../types/index.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

/**
 * エラーハンドリングミドルウェア
 */
export function errorHandler(
  error: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  // エラーをログに記録
  logger.error("Error occurred:", {
    name: error.name,
    message: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method,
  });

  // AppError の場合
  if (error instanceof AppError) {
    const response: ApiResponse = {
      success: false,
      error: error.message,
    };

    if (error.details) {
      response.data = error.details;
    }

    return res.status(error.statusCode).json(response);
  }

  // その他のエラー
  const response: ApiResponse = {
    success: false,
    error: env.server.isDevelopment
      ? error.message
      : "サーバーエラーが発生しました",
  };

  return res.status(500).json(response);
}

/**
 * 404 Not Found ハンドラー
 */
export function notFoundHandler(
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const response: ApiResponse = {
    success: false,
    error: "エンドポイントが見つかりません",
  };

  res.status(404).json(response);
}
