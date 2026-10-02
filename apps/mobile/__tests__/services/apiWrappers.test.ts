/** 画面向け API ラッパーのエンドポイント指定と応答の正規化を確認する。 */
const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPut = jest.fn();
const mockPatch = jest.fn();
const mockDelete = jest.fn();

jest.mock("../../services/apiClient", () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: (...args: unknown[]) => mockPut(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import { verifySubscription } from "../../services/subscriptionApi";
import { getUsage } from "../../services/usageApi";
import {
  createFridgeItem,
  deleteFridgeItem,
  getFridgeItems,
  updateFridgeItem,
} from "../../services/fridgeApi";
import {
  clearCheckedShoppingItems,
  createShoppingItem,
  deleteShoppingItem,
  getShoppingItems,
  toggleShoppingItem,
  updateShoppingItem,
} from "../../services/shoppingApi";
import {
  getSavedRecipes,
  saveRecipe,
  unsaveRecipe,
} from "../../services/savedRecipesApi";

describe("services API wrappers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("verifySubscription は正しいエンドポイントへPOSTする", async () => {
    const expected = {
      isPremium: true,
      expiresAt: "2026-12-31T00:00:00.000Z",
      verifiedFromRevenueCat: true,
    };
    mockPost.mockResolvedValue(expected);

    await expect(verifySubscription()).resolves.toEqual(expected);
    expect(mockPost).toHaveBeenCalledWith("/api/subscription/verify");
  });

  it("getUsage は /api/usage を取得する", async () => {
    const usage = {
      scan: { remaining: 1, base: 3, reward: 0, limit: 3 },
      recipe: { remaining: 2, base: 3, reward: 0, limit: 3 },
    };
    mockGet.mockResolvedValue(usage);

    await expect(getUsage()).resolves.toEqual(usage);
    expect(mockGet).toHaveBeenCalledWith("/api/usage", {
      timeout: 8000,
      retries: 0,
    });
  });

  it("getFridgeItems はレスポンスをFridgeItemに変換する", async () => {
    mockGet.mockResolvedValue([
      {
        id: "f1",
        name: "トマト",
        category: "野菜",
        quantity: "2個",
        expiry: "2026-02-10",
        freshness: 90,
        aiRecommended: true,
      },
    ]);

    await expect(getFridgeItems()).resolves.toEqual([
      {
        id: "f1",
        name: "トマト",
        image: "",
        category: "野菜",
        quantity: "2個",
        expiry: "2026-02-10",
        freshness: 90,
        aiRecommended: true,
      },
    ]);
    expect(mockGet).toHaveBeenCalledWith("/api/fridge");
  });

  it("getFridgeItems は配列以外を受けたら空配列を返す", async () => {
    mockGet.mockResolvedValue({});

    await expect(getFridgeItems()).resolves.toEqual([]);
  });

  it("createFridgeItem / updateFridgeItem / deleteFridgeItem が正しいAPIを呼ぶ", async () => {
    const response = {
      id: "f2",
      name: "牛乳",
      category: "乳製品",
      quantity: "1本",
      expiry: null,
      freshness: 70,
      aiRecommended: false,
      image: "",
    };
    mockPost.mockResolvedValue(response);
    mockPut.mockResolvedValue(response);

    await createFridgeItem({ name: "牛乳", category: "乳製品", quantity: "1本" });
    await updateFridgeItem("f2", { quantity: "2本" });
    await deleteFridgeItem("f2");

    expect(mockPost).toHaveBeenCalledWith("/api/fridge", {
      name: "牛乳",
      category: "乳製品",
      quantity: "1本",
    });
    expect(mockPut).toHaveBeenCalledWith("/api/fridge/f2", { quantity: "2本" });
    expect(mockDelete).toHaveBeenCalledWith("/api/fridge/f2");
  });

  it("shopping APIはcategoryフォールバックと各エンドポイントを処理する", async () => {
    mockGet.mockResolvedValue([
      {
        id: "s1",
        name: "塩",
        quantity: "1",
        category: "",
        checked: false,
        aiRecommended: false,
      },
    ]);
    mockPost.mockResolvedValue({
      id: "s1",
      name: "塩",
      quantity: "1",
      category: "その他",
      checked: false,
      aiRecommended: false,
    });
    mockPut.mockResolvedValue({
      id: "s1",
      name: "塩",
      quantity: "2",
      category: "その他",
      checked: false,
      aiRecommended: false,
    });
    mockPatch.mockResolvedValue({
      id: "s1",
      name: "塩",
      quantity: "2",
      category: "その他",
      checked: true,
      aiRecommended: false,
    });

    await expect(getShoppingItems()).resolves.toEqual([
      {
        id: "s1",
        name: "塩",
        quantity: "1",
        category: "その他",
        checked: false,
        aiRecommended: false,
        price: undefined,
      },
    ]);

    await createShoppingItem({ name: "塩" });
    await updateShoppingItem("s1", { quantity: "2" });
    await toggleShoppingItem("s1");
    await deleteShoppingItem("s1");
    await clearCheckedShoppingItems();

    expect(mockGet).toHaveBeenCalledWith("/api/shopping");
    expect(mockPost).toHaveBeenCalledWith("/api/shopping", { name: "塩" });
    expect(mockPut).toHaveBeenCalledWith("/api/shopping/s1", { quantity: "2" });
    expect(mockPatch).toHaveBeenCalledWith("/api/shopping/s1/toggle");
    expect(mockDelete).toHaveBeenCalledWith("/api/shopping/s1");
    expect(mockPost).toHaveBeenCalledWith("/api/shopping/clear-checked");
  });

  it("savedRecipes APIはtime文字列を数値に変換して保存する", async () => {
    const saved = { id: "r1", title: "カレー" };
    mockGet.mockResolvedValue({});
    mockPost.mockResolvedValue(saved);

    await expect(getSavedRecipes()).resolves.toEqual([]);

    const detail = {
      title: "カレー",
      description: "簡単",
      image: "",
      time: "25",
      ingredients: ["玉ねぎ"],
      steps: ["炒める"],
      aiGenerated: true,
    } as any;

    await expect(saveRecipe(detail)).resolves.toEqual(saved);
    expect(mockPost).toHaveBeenCalledWith(
      "/api/recipes/saved",
      expect.objectContaining({
        title: "カレー",
        time: 25,
        servings: 2,
        difficulty: "普通",
        category: "その他",
        tags: [],
      })
    );

    await unsaveRecipe("r1");
    expect(mockDelete).toHaveBeenCalledWith("/api/recipes/saved/r1");
  });
});
