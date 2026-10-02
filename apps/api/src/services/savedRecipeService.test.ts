/** 保存レシピの DB 応答変換と無料枠の上限判定を確認する。 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, getSupabaseUserClientMock } = vi.hoisted(() => ({
  prismaMock: {
    favoriteRecipe: { findMany: vi.fn(), count: vi.fn() },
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
  beforeEach(() => vi.clearAllMocks());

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
});
