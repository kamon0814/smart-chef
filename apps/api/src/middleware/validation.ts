/**
 * Validation Middleware
 */

import { NextFunction, Request, Response } from "express";
import { z, ZodError } from "zod";
import { ValidationError } from "../utils/errors.js";

/**
 * リクエストボディのバリデーション
 */
export function validateBody<T extends z.ZodType>(schema: T) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));

        next(new ValidationError("入力内容が正しくありません", details));
      } else {
        next(error);
      }
    }
  };
}

/**
 * クエリパラメータのバリデーション
 */
export function validateQuery<T extends z.ZodType>(schema: T) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.query = (await schema.parseAsync(req.query)) as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));

        next(
          new ValidationError("クエリパラメータが正しくありません", details)
        );
      } else {
        next(error);
      }
    }
  };
}

/**
 * パラメータのバリデーション
 */
export function validateParams<T extends z.ZodType>(schema: T) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.params = (await schema.parseAsync(req.params)) as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));

        next(new ValidationError("パラメータが正しくありません", details));
      } else {
        next(error);
      }
    }
  };
}
