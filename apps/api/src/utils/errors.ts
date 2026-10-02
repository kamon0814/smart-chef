/**
 * Custom Error Classes
 */

import { ErrorCode } from "../types/index.js";

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    public message: string,
    public statusCode: number = 500,
    public details?: any
  ) {
    super(message);
    this.name = "AppError";
    Error.captureStackTrace(this, this.constructor);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = "認証が必要です") {
    super(ErrorCode.UNAUTHORIZED, message, 401);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = "アクセスが拒否されました") {
    super(ErrorCode.FORBIDDEN, message, 403);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = "リソースが見つかりません") {
    super(ErrorCode.NOT_FOUND, message, 404);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends AppError {
  constructor(message: string = "入力内容が正しくありません", details?: any) {
    super(ErrorCode.VALIDATION_ERROR, message, 400, details);
    this.name = "ValidationError";
  }
}

export class BadRequestError extends AppError {
  constructor(message: string = "リクエストが不正です", details?: any) {
    super(ErrorCode.VALIDATION_ERROR, message, 400, details);
    this.name = "BadRequestError";
  }
}

export class TooManyRequestsError extends AppError {
  constructor(
    message: string = "本日の利用回数の上限に達しました",
    details?: { remaining?: number; resetAt?: string }
  ) {
    super(ErrorCode.RATE_LIMIT_EXCEEDED, message, 429, details);
    this.name = "TooManyRequestsError";
  }
}

export class DatabaseError extends AppError {
  constructor(
    message: string = "データベースエラーが発生しました",
    details?: any
  ) {
    super(ErrorCode.DATABASE_ERROR, message, 500, details);
    this.name = "DatabaseError";
  }
}

export class ExternalAPIError extends AppError {
  constructor(
    message: string = "外部APIとの通信に失敗しました",
    details?: any
  ) {
    super(ErrorCode.EXTERNAL_API_ERROR, message, 502, details);
    this.name = "ExternalAPIError";
  }
}
