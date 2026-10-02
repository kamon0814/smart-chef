/** RevenueCat との同期結果と外部 API 障害時の DB キャッシュへの切り替えを確認する。 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, envMock, loggerMock } = vi.hoisted(() => ({
  prismaMock: {
    userEntitlement: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  },
  envMock: {
    revenuecat: {
      apiKey: "rc_test_key",
      apiTimeoutMs: 50,
    },
  },
  loggerMock: {
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("../config/database.js", () => ({
  default: prismaMock,
}));

vi.mock("../config/env.js", () => ({
  env: envMock,
}));

vi.mock("../utils/logger.js", () => ({
  logger: loggerMock,
}));

import { isUserPremium, verifyAndSync } from "./subscriptionService.js";

function createRevenueCatResponse(expiresDate: string | null) {
  return new Response(
    JSON.stringify({
      subscriber: {
        entitlements: {
          "スマシェフ Premium": {
            expires_date: expiresDate,
            purchase_date: new Date().toISOString(),
            product_identifier: "SmartChef.Premium_Monthly",
          },
        },
        subscriptions: {},
        non_subscriptions: {},
      },
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }
  );
}

describe("subscriptionService.verifyAndSync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    envMock.revenuecat.apiKey = "rc_test_key";
    envMock.revenuecat.apiTimeoutMs = 50;
    prismaMock.userEntitlement.findUnique.mockResolvedValue(null);
    prismaMock.userEntitlement.upsert.mockResolvedValue({});
  });

  it("RevenueCat 検証成功時は verifiedFromRevenueCat=true を返し DB を更新する", async () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(createRevenueCatResponse(future));
    vi.stubGlobal("fetch", fetchMock);

    const result = await verifyAndSync("user-1");

    expect(result.isPremium).toBe(true);
    expect(result.verifiedFromRevenueCat).toBe(true);
    expect(prismaMock.userEntitlement.upsert).toHaveBeenCalledOnce();
    expect(prismaMock.userEntitlement.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user-1" },
        update: expect.objectContaining({
          isActive: true,
          entitlementId: "SmartChef.Premium_Monthly",
        }),
      })
    );
  });

  it("REVENUECAT_API_KEY 未設定時は DB キャッシュにフォールバックする", async () => {
    envMock.revenuecat.apiKey = "";
    const cachedExpiry = new Date(Date.now() + 10 * 60 * 1000);
    prismaMock.userEntitlement.findUnique.mockResolvedValue({
      isActive: true,
      expiresAt: cachedExpiry,
    });

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await verifyAndSync("user-2");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.isPremium).toBe(true);
    expect(result.expiresAt).toEqual(cachedExpiry);
    expect(result.verifiedFromRevenueCat).toBe(false);
    expect(prismaMock.userEntitlement.upsert).not.toHaveBeenCalled();
  });

  it("RevenueCat API エラー時は DB キャッシュにフォールバックする", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("upstream error", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    prismaMock.userEntitlement.findUnique.mockResolvedValue({
      isActive: false,
      expiresAt: null,
    });

    const result = await verifyAndSync("user-3");

    expect(result.isPremium).toBe(false);
    expect(result.verifiedFromRevenueCat).toBe(false);
    expect(prismaMock.userEntitlement.upsert).not.toHaveBeenCalled();
  });

  it("RevenueCat タイムアウト時は DB キャッシュにフォールバックする", async () => {
    envMock.revenuecat.apiTimeoutMs = 5;
    prismaMock.userEntitlement.findUnique.mockResolvedValue({
      isActive: true,
      expiresAt: null,
    });

    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          (err as Error & { name: string }).name = "AbortError";
          reject(err);
        });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await verifyAndSync("user-4");

    expect(result.isPremium).toBe(true);
    expect(result.verifiedFromRevenueCat).toBe(false);
    expect(prismaMock.userEntitlement.upsert).not.toHaveBeenCalled();
  });
});

describe("subscriptionService.isUserPremium", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("期限付き有効サブスクは true", async () => {
    prismaMock.userEntitlement.findUnique.mockResolvedValue({
      isActive: true,
      expiresAt: new Date(Date.now() + 10000),
    });
    await expect(isUserPremium("user-a")).resolves.toBe(true);
  });

  it("期限切れは false", async () => {
    prismaMock.userEntitlement.findUnique.mockResolvedValue({
      isActive: true,
      expiresAt: new Date(Date.now() - 10000),
    });
    await expect(isUserPremium("user-b")).resolves.toBe(false);
  });
});
