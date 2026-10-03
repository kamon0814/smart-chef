/** 保存レシピの DB 応答変換と無料枠の上限判定を確認する。 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, getSupabaseUserClientMock } = vi.hoisted(() => ({
  prismaMock: {
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
    favoriteRecipe: { findMany: vi.fn(), count: vi.fn(), create: vi.fn() },
    recipe: { create: vi.fn() },
  },
  getSupabaseUserClientMock: vi.fn(),
}));

vi.mock("../config/database.js", () => ({ default: prismaMock }));
vi.mock("../config/supabase.js", () => ({
  getSupabaseUserClient: getSupabaseUserClientMock,
}));

import { getSavedRecipes, saveRecipe } from "./savedRecipeService.js";

const recipeRow = {
  id: "recipe-1",
  title: "トマトスープ",
  description: null,
  image: null,
  time: 20,
  servings: 2,
  difficulty: "簡単",
  ingredients: '[{"name":"トマト"}]',
  steps: '[{"description":"煮る"}]',
  tips: '["温める"]',
  category: "スープ",
  tags: "簡単,野菜",
  aiGenerated: true,
  createdAt: "2026-10-01T00:00:00.000Z",
};

describe("savedRecipeService", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    prismaMock.$transaction.mockImplementation((operation) => operation(prismaMock));
    prismaMock.$queryRaw.mockResolvedValue([{ id: "user-1" }]);
  });

  it("Supabase の結合結果と JSON 列を API 応答へ変換する", async () => {
    const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn() };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.order.mockResolvedValue({
      data: [{ recipe: recipeRow }, { recipe: null }],
      error: null,
    });
    const from = vi.fn().mockReturnValue(query);
    getSupabaseUserClientMock.mockReturnValue({ from });

    const result = await getSavedRecipes("user-1", {
      authProvider: "supabase",
      authToken: "user-token",
    });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "recipe-1",
      time: "20",
      ingredients: [{ name: "トマト" }],
      tips: ["温める"],
      savedAt: "2026-10-01T00:00:00.000Z",
    });
    expect(prismaMock.favoriteRecipe.findMany).not.toHaveBeenCalled();
  });

  it("保存済み件数が無料枠に達したら新規作成しない", async () => {
    prismaMock.favoriteRecipe.count.mockResolvedValue(30);
    await expect(
      saveRecipe("user-1", {
        title: "トマトスープ",
        time: 20,
        ingredients: [],
        steps: [],
      })
    ).rejects.toThrow();
    expect(prismaMock.recipe.create).not.toHaveBeenCalled();
  });

  it("Supabase ユーザーの保存も API のトランザクションで本人に紐づける", async () => {
    const from = vi.fn();
    getSupabaseUserClientMock.mockReturnValue({ from });
    prismaMock.favoriteRecipe.count.mockResolvedValue(29);
    prismaMock.recipe.create.mockResolvedValue(recipeRow);
    const result = await saveRecipe("user-1", {
      title: "トマトスープ", time: 20, ingredients: [], steps: [],
    }, {}, { authProvider: "supabase", authToken: "user-token" });

    expect(result.id).toBe("recipe-1");
    expect(prismaMock.$queryRaw.mock.calls[0][1]).toBe("user-1");
    expect(prismaMock.favoriteRecipe.count).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(prismaMock.favoriteRecipe.create).toHaveBeenCalledWith({
      data: { userId: "user-1", recipeId: "recipe-1" },
    });
    expect(from).not.toHaveBeenCalled();
  });

  it("削除済みユーザーでは保存しない", async () => {
    prismaMock.$queryRaw.mockResolvedValue([]);
    await expect(saveRecipe("deleted-user", {
      title: "スープ", time: 20, ingredients: [], steps: [],
    })).rejects.toMatchObject({ statusCode: 401 });
    expect(prismaMock.recipe.create).not.toHaveBeenCalled();
  });

  it("Supabase 設定不足を管理用 DB 接続で回避しない", async () => {
    getSupabaseUserClientMock.mockReturnValue(null);
    await expect(saveRecipe("user-1", {
      title: "スープ", time: 20, ingredients: [], steps: [],
    }, {}, { authProvider: "supabase", authToken: "user-token" }))
      .rejects.toThrow("Supabase user client is not configured");
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });
});
