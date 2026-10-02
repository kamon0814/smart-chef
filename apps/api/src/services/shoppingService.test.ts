/** 買い物リストのユーザー分離と Supabase 接続失敗時の安全な挙動を確認する。 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, getSupabaseUserClientMock } = vi.hoisted(() => ({
  prismaMock: { shoppingItem: { findMany: vi.fn() } },
  getSupabaseUserClientMock: vi.fn(),
}));

vi.mock("../config/database.js", () => ({ default: prismaMock }));
vi.mock("../config/supabase.js", () => ({
  getSupabaseUserClient: getSupabaseUserClientMock,
}));

import { getShoppingItems } from "./shoppingService.js";

const row = {
  id: "item-1",
  name: "トマト",
  quantity: "2個",
  category: "野菜",
  checked: false,
  aiRecommended: false,
  price: null,
};

describe("getShoppingItems", () => {
  beforeEach(() => vi.clearAllMocks());

  it("従来認証では Prisma の検索をユーザー ID で絞る", async () => {
    prismaMock.shoppingItem.findMany.mockResolvedValue([row]);
    const items = await getShoppingItems("user-1", { authProvider: "legacy" });
    expect(prismaMock.shoppingItem.findMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      orderBy: [{ checked: "asc" }, { createdAt: "desc" }],
    });
    expect(items).toEqual([{ ...row, price: undefined }]);
    expect(getSupabaseUserClientMock).not.toHaveBeenCalled();
  });

  it("Supabase 認証ではユーザートークンと userId で絞る", async () => {
    const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn() };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.order.mockReturnValueOnce(query).mockResolvedValueOnce({
      data: [row],
      error: null,
    });
    const from = vi.fn().mockReturnValue(query);
    getSupabaseUserClientMock.mockReturnValue({ from });

    const items = await getShoppingItems("user-1", {
      authProvider: "supabase",
      authToken: "user-token",
    });

    expect(getSupabaseUserClientMock).toHaveBeenCalledWith("user-token");
    expect(from).toHaveBeenCalledWith("shopping_items");
    expect(query.eq).toHaveBeenCalledWith("userId", "user-1");
    expect(items).toEqual([{ ...row, price: undefined }]);
    expect(prismaMock.shoppingItem.findMany).not.toHaveBeenCalled();
  });

  it("Supabase 設定が不足しても Prisma には切り替えない", async () => {
    getSupabaseUserClientMock.mockReturnValue(null);
    await expect(
      getShoppingItems("user-1", {
        authProvider: "supabase",
        authToken: "user-token",
      })
    ).rejects.toThrow("Supabase user client is not configured");
    expect(prismaMock.shoppingItem.findMany).not.toHaveBeenCalled();
  });

  it("Supabase トークンがない場合も Prisma には切り替えない", async () => {
    await expect(
      getShoppingItems("user-1", { authProvider: "supabase" })
    ).rejects.toThrow("Supabase user token is required");
    expect(prismaMock.shoppingItem.findMany).not.toHaveBeenCalled();
  });

  it("DB の戻り値が契約と異なる場合は不正な値を API に渡さない", async () => {
    prismaMock.shoppingItem.findMany.mockResolvedValue([
      { ...row, checked: "false" },
    ]);
    await expect(getShoppingItems("user-1")).rejects.toThrow();
  });
});
