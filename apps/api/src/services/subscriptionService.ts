/**
 * Subscription Service
 * RevenueCat REST API でサーバーサイド検証し、DBに同期する
 */

import prisma from "../config/database.js";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

const REVENUECAT_API_BASE = "https://api.revenuecat.com/v1";
const ENTITLEMENT_ID = "スマシェフ Premium";
const DEFAULT_REVENUECAT_TIMEOUT_MS = 5000;

interface RevenueCatEntitlement {
  expires_date: string | null;
  purchase_date: string | null;
  product_identifier: string;
}

interface RevenueCatSubscriberResponse {
  subscriber: {
    entitlements: Record<string, RevenueCatEntitlement>;
    subscriptions: Record<string, unknown>;
    non_subscriptions: Record<string, unknown[]>;
  };
}

export interface VerifyAndSyncResult {
  isPremium: boolean;
  expiresAt: Date | null;
  verifiedFromRevenueCat: boolean;
}

interface CachedPremiumResult {
  isPremium: boolean;
  expiresAt: Date | null;
}

async function getCachedPremiumResult(userId: string): Promise<CachedPremiumResult> {
  try {
    const entitlement = await prisma.userEntitlement.findUnique({
      where: { userId },
      select: { isActive: true, expiresAt: true },
    });

    if (!entitlement?.isActive) {
      return { isPremium: false, expiresAt: entitlement?.expiresAt ?? null };
    }

    // No expiry means lifetime
    if (!entitlement.expiresAt) {
      return { isPremium: true, expiresAt: null };
    }

    return {
      isPremium: entitlement.expiresAt.getTime() > Date.now(),
      expiresAt: entitlement.expiresAt,
    };
  } catch (error) {
    logger.error("[Subscription] cached premium check failed:", error);
    return { isPremium: false, expiresAt: null };
  }
}

function getRevenueCatTimeoutMs(): number {
  const timeout = env.revenuecat.apiTimeoutMs;
  if (!Number.isFinite(timeout) || timeout <= 0) {
    return DEFAULT_REVENUECAT_TIMEOUT_MS;
  }
  return timeout;
}

/**
 * RevenueCat REST API を呼び、entitlement の有効性を判定し、DBにupsert
 */
export async function verifyAndSync(userId: string): Promise<VerifyAndSyncResult> {
  const apiKey = env.revenuecat.apiKey;
  if (!apiKey) {
    logger.warn(
      "[Subscription] REVENUECAT_API_KEY not configured, falling back to DB cache"
    );
    const cached = await getCachedPremiumResult(userId);
    return { ...cached, verifiedFromRevenueCat: false };
  }

  const url = `${REVENUECAT_API_BASE}/subscribers/${encodeURIComponent(userId)}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    getRevenueCatTimeoutMs()
  );

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      logger.error("[Subscription] RevenueCat API timeout");
    } else {
      logger.error("[Subscription] RevenueCat API request failed:", error);
    }
    const cached = await getCachedPremiumResult(userId);
    return { ...cached, verifiedFromRevenueCat: false };
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    logger.error(
      `[Subscription] RevenueCat API error: ${response.status} ${response.statusText}`
    );
    const cached = await getCachedPremiumResult(userId);
    return { ...cached, verifiedFromRevenueCat: false };
  }

  const data = (await response.json()) as RevenueCatSubscriberResponse;
  const entitlement = data.subscriber.entitlements[ENTITLEMENT_ID];

  let isActive = false;
  let expiresAt: Date | null = null;

  if (entitlement) {
    expiresAt = entitlement.expires_date ? new Date(entitlement.expires_date) : null;

    if (expiresAt) {
      isActive = expiresAt.getTime() > Date.now();
    } else {
      // lifetime purchase (no expiry)
      isActive = true;
    }
  }

  const entitlementId = entitlement?.product_identifier || ENTITLEMENT_ID;

  await prisma.userEntitlement.upsert({
    where: { userId },
    update: {
      entitlementId,
      isActive,
      expiresAt,
      lastEventAt: new Date(),
      source: "revenuecat",
    },
    create: {
      userId,
      entitlementId,
      isActive,
      expiresAt,
      lastEventAt: new Date(),
      source: "revenuecat",
    },
  });

  logger.info(
    `[Subscription] verifyAndSync userId=${userId} active=${isActive} expires=${expiresAt?.toISOString() ?? "none"}`
  );

  return { isPremium: isActive, expiresAt, verifiedFromRevenueCat: true };
}

/**
 * DBのみの高速チェック（status=active かつ expiresAt > now）
 */
export async function isUserPremium(userId: string): Promise<boolean> {
  const cached = await getCachedPremiumResult(userId);
  return cached.isPremium;
}
