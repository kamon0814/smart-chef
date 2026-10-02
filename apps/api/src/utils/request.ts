/** HTTP パラメータと認証済みユーザー ID の取り出しを共通化する。 */
import type { Request } from "express";
import { BadRequestError, UnauthorizedError } from "./errors.js";

/**
 * 認証済みユーザーIDを取得
 */
export function requireUserId(req: Request): string {
  const userId = req.user?.userId;
  if (!userId) {
    throw new UnauthorizedError("認証が必要です");
  }
  return userId;
}

/**
 * ルートパラメータを文字列として取得
 */
export function requireParamString(req: Request, key: string): string {
  const value = req.params[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new BadRequestError(`${key}が不正です`);
  }
  return value;
}
