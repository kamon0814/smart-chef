/**
 * RevenueCat Webhook Controller
 */

import type { Request, Response } from "express";
import { timingSafeEqual } from "node:crypto";
import prisma from "../config/database.js";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

type RevenueCatEvent = {
  type?: string;
  app_user_id?: string;
  entitlements?: Record<string, { expires_date_ms?: number | string }>;
  expiration_at_ms?: number | string;
  purchased_at_ms?: number | string;
  event_timestamp_ms?: number | string;
};

function parseMs(value?: number | string | null): Date | null {
  if (value === undefined || value === null || value === "") return null;
  const num = typeof value === "string" ? parseInt(value, 10) : value;
  if (!Number.isFinite(num)) return null;
  const date = new Date(num);
  return Number.isNaN(date.getTime()) ? null : date;
}

function resolveEntitlementId(event: RevenueCatEvent): string {
  const keys = event.entitlements ? Object.keys(event.entitlements) : [];
  return keys[0] || "スマシェフ Premium";
}

function resolveExpiresAt(event: RevenueCatEvent): Date | null {
  const direct = parseMs(event.expiration_at_ms);
  if (direct) return direct;
  const entId = resolveEntitlementId(event);
  const ent = event.entitlements?.[entId];
  return parseMs(ent?.expires_date_ms);
}

function isActiveEvent(eventType: string): boolean {
  const inactive = new Set([
    "EXPIRATION",
    "CANCELLATION",
    "REFUND",
    "REVOKE",
    "BILLING_ISSUE",
    "PAUSE",
  ]);
  if (inactive.has(eventType)) return false;
  return true;
}

function isValidWebhook(req: Request): boolean {
  const secret = env.revenuecat.webhookSecret;
  if (!secret) return false;
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : auth;
  const received = Buffer.from(token);
  const expected = Buffer.from(secret);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function revenuecatWebhook(req: Request, res: Response) {
  if (!isValidWebhook(req)) {
    return res.status(401).json({ success: false, error: "unauthorized" });
  }

  const payload = req.body ?? {};
  const event: RevenueCatEvent = payload.event ?? payload;
  const userId = event.app_user_id;
  const eventType = (event.type ?? "").toString();

  if (!userId) {
    return res.status(400).json({ success: false, error: "missing user id" });
  }

  const entitlementId = resolveEntitlementId(event);
  const expiresAt = resolveExpiresAt(event);
  const eventAt = parseMs(event.event_timestamp_ms);
  if (!eventAt || !eventType) {
    return res.status(400).json({ success: false, error: "missing event timestamp or type" });
  }
  const activeByType = eventType ? isActiveEvent(eventType) : false;
  const activeByExpiry = expiresAt ? expiresAt.getTime() > Date.now() : true;
  const isActive = activeByType && activeByExpiry;

  const state = { entitlementId, isActive, expiresAt, lastEventAt: eventAt, source: "revenuecat" };
  const newer = {
    userId,
    OR: [{ lastEventAt: null }, { lastEventAt: { lt: eventAt } }],
  };
  // 再送・順序逆転したイベントが新しい購読状態を上書きしないようにする。
  const updated = await prisma.userEntitlement.updateMany({ where: newer, data: state });
  if (updated.count === 0) {
    const created = await prisma.userEntitlement.createMany({
      data: [{ userId, ...state }],
      skipDuplicates: true,
    });
    if (created.count === 0) {
      // 別のリクエストが行を作った直後でも、新しい時刻の通知なら反映する。
      await prisma.userEntitlement.updateMany({ where: newer, data: state });
    }
  }

  logger.info(`[RevenueCat] processed event type=${eventType}`);

  return res.json({ success: true });
}
