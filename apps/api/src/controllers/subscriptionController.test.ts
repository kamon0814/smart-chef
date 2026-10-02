/** サブスクリプション API の認証、検証結果、フォールバック応答を確認する。 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyAndSyncMock, isUserPremiumMock } = vi.hoisted(() => ({
  verifyAndSyncMock: vi.fn(),
  isUserPremiumMock: vi.fn(),
}));

vi.mock("../services/subscriptionService.js", () => ({
  verifyAndSync: verifyAndSyncMock,
  isUserPremium: isUserPremiumMock,
}));

import { status, verify } from "./subscriptionController.js";

function createRes() {
  const res: {
    statusCode: number;
    body: unknown;
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  } = {
    statusCode: 200,
    body: undefined,
    status: vi.fn(),
    json: vi.fn(),
  };

  res.status.mockImplementation((code: number) => {
    res.statusCode = code;
    return res;
  });
  res.json.mockImplementation((body: unknown) => {
    res.body = body;
    return res;
  });

  return res;
}

describe("subscriptionController.verify", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("verifiedFromRevenueCat を含むレスポンスを返す", async () => {
    verifyAndSyncMock.mockResolvedValue({
      isPremium: true,
      expiresAt: new Date("2026-03-01T00:00:00.000Z"),
      verifiedFromRevenueCat: true,
    });
    const req = { user: { userId: "user-1" } } as any;
    const res = createRes();

    await verify(req, res as any);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        isPremium: true,
        expiresAt: "2026-03-01T00:00:00.000Z",
        verifiedFromRevenueCat: true,
      },
    });
  });

  it("未認証時は 401 を返す", async () => {
    const req = {} as any;
    const res = createRes();

    await verify(req, res as any);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ success: false, error: "Unauthorized" });
  });

  it("フォールバック時は verifiedFromRevenueCat=false を返す", async () => {
    verifyAndSyncMock.mockResolvedValue({
      isPremium: false,
      expiresAt: null,
      verifiedFromRevenueCat: false,
    });
    const req = { user: { userId: "user-3" } } as any;
    const res = createRes();

    await verify(req, res as any);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        isPremium: false,
        expiresAt: null,
        verifiedFromRevenueCat: false,
      },
    });
  });
});

describe("subscriptionController.status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("DB キャッシュのプレミアム状態を返す", async () => {
    isUserPremiumMock.mockResolvedValue(true);
    const req = { user: { userId: "user-2" } } as any;
    const res = createRes();

    await status(req, res as any);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ success: true, data: { isPremium: true } });
  });
});
