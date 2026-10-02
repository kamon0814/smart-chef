/** レシピ生成時のロケール選択と、提案 API 応答の正規化を確認する。 */
const mockPost = jest.fn();
const mockGetStoredLocale = jest.fn();
const mockGetLocales = jest.fn();

jest.mock("../../services/apiClient", () => ({
  apiClient: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

jest.mock("@/hooks/useLocale", () => ({
  getStoredLocale: (...args: unknown[]) => mockGetStoredLocale(...args),
}));

jest.mock("expo-localization", () => ({
  getLocales: (...args: unknown[]) => mockGetLocales(...args),
}));

import { generateRecipe, suggestRecipes } from "../../services/recipeService";

describe("services/recipeService", () => {
  let logSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetLocales.mockReturnValue([{ languageCode: "ja" }]);
    logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it("generateRecipe は保存ロケールを解決してAPIへ渡す", async () => {
    mockGetStoredLocale.mockResolvedValue("en");
    const recipe = { title: "Pasta" };
    mockPost.mockResolvedValue(recipe);

    await expect(generateRecipe(["tomato"], { servings: 2 })).resolves.toEqual(recipe);
    expect(mockPost).toHaveBeenCalledWith(
      "/api/recipes/generate",
      {
        ingredients: ["tomato"],
        preferences: { servings: 2 },
        reward: false,
        locale: "en",
      },
      { timeout: 120000 }
    );
  });

  it("generateRecipe はロケール取得失敗時にjaへフォールバックする", async () => {
    mockGetStoredLocale.mockRejectedValue(new Error("storage error"));
    mockPost.mockResolvedValue({ title: "カレー" });

    await generateRecipe(["玉ねぎ"], undefined, { reward: true });

    expect(mockPost).toHaveBeenCalledWith(
      "/api/recipes/generate",
      {
        ingredients: ["玉ねぎ"],
        preferences: undefined,
        reward: true,
        locale: "ja",
      },
      { timeout: 120000 }
    );
  });

  it("suggestRecipes はsystem設定時に端末ロケールを使い、有効な配列のみ返す", async () => {
    mockGetStoredLocale.mockResolvedValue("system");
    mockGetLocales.mockReturnValue([{ languageCode: "en" }]);

    const valid = { title: "Soup" };
    mockPost.mockResolvedValue([valid, null, "bad"]);

    await expect(
      suggestRecipes(["onion"], 3, { category: "dinner", preferences: { servings: 2 } })
    ).resolves.toEqual([valid]);

    expect(mockPost).toHaveBeenCalledWith(
      "/api/recipes/suggest?count=3",
      {
        ingredients: ["onion"],
        reward: false,
        category: "dinner",
        preferences: { servings: 2 },
        locale: "en",
      },
      { timeout: 120000 }
    );
  });

  it("suggestRecipes はnull/非配列レスポンスを空配列へ正規化する", async () => {
    mockGetStoredLocale.mockResolvedValue("ja");

    mockPost.mockResolvedValueOnce(null);
    await expect(suggestRecipes(["a"])).resolves.toEqual([]);

    mockPost.mockResolvedValueOnce({ not: "array" });
    await expect(suggestRecipes(["a"])).resolves.toEqual([]);
  });
});
