/** 冷蔵庫データの日時、カテゴリ、DB 応答の検証と更新時の境界条件を確認する。 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, getSupabaseUserClientMock } = vi.hoisted(() => ({
  prismaMock: {
    fridgeItem: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
  getSupabaseUserClientMock: vi.fn(),
}));

vi.mock("../config/database.js", () => ({ default: prismaMock }));
vi.mock("../config/supabase.js", () => ({
  getSupabaseUserClient: getSupabaseUserClientMock,
}));

import { getFridgeItems, updateFridgeItem } from "./fridgeService.js";

const row = {
  id: "item-1",
  name: "トマト",
  category: "野菜",
  quantity: "2",
  unit: null,
  image: null,
  expiryDate: "2026-10-04T00:00:00.000Z",
  freshness: 100,
  aiRecommended: false,
  notes: null,
};

describe("fridgeService", () => {
  beforeEach(() => vi.clearAllMocks());

  it("Supabase の日時文字列を表示用に変換し、期限未設定を最後に並べる", async () => {
    const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn() };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.order.mockResolvedValue({
      data: [{ ...row, id: "no-expiry", expiryDate: null }, row],
      error: null,
    });
    const from = vi.fn().mockReturnValue(query);
    getSupabaseUserClientMock.mockReturnValue({ from });

    const result = await getFridgeItems("user-1", {
      authProvider: "supabase",
      authToken: "user-token",
    });

    expect(result.map((item) => item.id)).toEqual(["item-1", "no-expiry"]);
    expect(result[0].expiry).toBe("2026-10-04");
    expect(query.eq).toHaveBeenCalledWith("userId", "user-1");
    expect(prismaMock.fridgeItem.findMany).not.toHaveBeenCalled();
  });

  it("Prisma の Date と不正な DB 応答を区別する", async () => {
    prismaMock.fridgeItem.findMany.mockResolvedValueOnce([
      { ...row, expiryDate: new Date("2026-10-04T00:00:00.000Z") },
    ]);
    expect((await getFridgeItems("user-1"))[0].expiry).toBe("2026-10-04");

    prismaMock.fridgeItem.findMany.mockResolvedValueOnce([
      { ...row, freshness: "100" },
    ]);
    await expect(getFridgeItems("user-1")).rejects.toThrow();
  });

  it("明示された空の期限だけを解除し、カテゴリを正規化する", async () => {
    prismaMock.fridgeItem.findFirst.mockResolvedValue({ id: "item-1" });
    prismaMock.fridgeItem.update.mockResolvedValue({ ...row, expiryDate: null });

    await updateFridgeItem("user-1", "item-1", {
      expiry: "",
      category: "  野菜  ",
    });

    expect(prismaMock.fridgeItem.update).toHaveBeenCalledWith({
      where: { id: "item-1" },
      data: { category: "野菜", expiryDate: null },
    });
  });
});
