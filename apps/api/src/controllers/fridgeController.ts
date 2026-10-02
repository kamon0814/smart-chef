/**
 * Fridge Controller
 */

import { NextFunction, Request, Response } from "express";
import * as fridgeService from "../services/fridgeService.js";
import { requireParamString, requireUserId } from "../utils/request.js";

export async function getItems(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const items = await fridgeService.getFridgeItems(userId, {
      authToken: req.authToken,
      authProvider: req.authProvider,
    });
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
}

export async function createItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const item = await fridgeService.createFridgeItem(userId, req.body, {
      authToken: req.authToken,
      authProvider: req.authProvider,
    });
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
}

export async function updateItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const id = requireParamString(req, "id");
    const item = await fridgeService.updateFridgeItem(
      userId,
      id,
      req.body,
      {
        authToken: req.authToken,
        authProvider: req.authProvider,
      }
    );
    if (!item) {
      res.status(404).json({ success: false, error: "アイテムが見つかりません" });
      return;
    }
    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
}

export async function deleteItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const id = requireParamString(req, "id");
    const deleted = await fridgeService.deleteFridgeItem(userId, id, {
      authToken: req.authToken,
      authProvider: req.authProvider,
    });
    if (!deleted) {
      res.status(404).json({ success: false, error: "アイテムが見つかりません" });
      return;
    }
    res.json({ success: true, message: "削除しました" });
  } catch (error) {
    next(error);
  }
}
