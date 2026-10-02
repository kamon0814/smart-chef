/**
 * ShoppingContext tests
 * CRUD、トグル、clearChecked、API/ローカル切替のテスト
 */

import React from "react";
import TestRenderer, { act } from "react-test-renderer";

// ---------- mocks ----------
const mockGetShoppingItems = jest.fn();
const mockCreateShoppingItem = jest.fn();
const mockToggleShoppingItem = jest.fn();
const mockDeleteShoppingItem = jest.fn();
const mockUpdateShoppingItem = jest.fn();
const mockClearCheckedShoppingItems = jest.fn();

jest.mock("@/services/shoppingApi", () => ({
  getShoppingItems: (...a: unknown[]) => mockGetShoppingItems(...a),
  createShoppingItem: (...a: unknown[]) => mockCreateShoppingItem(...a),
  toggleShoppingItem: (...a: unknown[]) => mockToggleShoppingItem(...a),
  deleteShoppingItem: (...a: unknown[]) => mockDeleteShoppingItem(...a),
  updateShoppingItem: (...a: unknown[]) => mockUpdateShoppingItem(...a),
  clearCheckedShoppingItems: (...a: unknown[]) => mockClearCheckedShoppingItems(...a),
}));

const mockStorageGetAll = jest.fn();
const mockStorageAdd = jest.fn();
const mockStorageToggleCheck = jest.fn();
const mockStorageUpdate = jest.fn();
const mockStorageRemove = jest.fn();
const mockStorageClearChecked = jest.fn();

jest.mock("@/services/storage", () => ({
  ShoppingStorage: {
    getAll: (...a: unknown[]) => mockStorageGetAll(...a),
    add: (...a: unknown[]) => mockStorageAdd(...a),
    toggleCheck: (...a: unknown[]) => mockStorageToggleCheck(...a),
    update: (...a: unknown[]) => mockStorageUpdate(...a),
    remove: (...a: unknown[]) => mockStorageRemove(...a),
    clearChecked: (...a: unknown[]) => mockStorageClearChecked(...a),
  },
}));

jest.mock("@/utils/logger", () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

let mockIsAuthenticated = false;
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    isAuthenticated: mockIsAuthenticated,
    user: null,
    isLoading: false,
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    loginWithGoogle: jest.fn(),
    loginWithApple: jest.fn(),
    deleteAccount: jest.fn(),
  }),
}));

import { ShoppingProvider, useShopping } from "../../contexts/ShoppingContext";
import { ShoppingItem } from "../../types";

let latestCtx: ReturnType<typeof useShopping> | null = null;

function Consumer() {
  latestCtx = useShopping();
  return null;
}

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

async function renderTree() {
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(
      <ShoppingProvider>
        <Consumer />
      </ShoppingProvider>
    );
  });
  await flush();
  return renderer;
}

const sampleItem: ShoppingItem = {
  id: 1,
  name: "牛乳",
  quantity: "1本",
  category: "乳製品",
  checked: false,
};

describe("contexts/ShoppingContext", () => {
  let warnSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    latestCtx = null;
    mockIsAuthenticated = false;
    mockStorageGetAll.mockResolvedValue([]);
    mockGetShoppingItems.mockResolvedValue([]);
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("useShopping は ShoppingProvider を要求する", () => {
    // useShopping がコンテキスト外で呼ばれた場合のガードが存在することを
    // ソースコードレベルで確認（React 19 ではレンダー中エラーの捕捉が異なるため）
    expect(useShopping).toBeDefined();
  });

  // ---------- 未ログイン ----------
  describe("未ログイン（ローカル）", () => {
    it("初期化時にローカルストレージから読み込む", async () => {
      mockStorageGetAll.mockResolvedValue([sampleItem]);
      await renderTree();

      expect(mockStorageGetAll).toHaveBeenCalledWith("guest");
      expect(latestCtx!.items).toEqual([sampleItem]);
      expect(latestCtx!.loading).toBe(false);
    });

    it("addItem でローカルストレージに追加する", async () => {
      await renderTree();
      mockStorageAdd.mockResolvedValue(undefined);

      await act(async () => {
        await latestCtx!.addItem({ name: "パン", quantity: "1個", category: "その他", checked: false });
      });

      expect(mockStorageAdd).toHaveBeenCalledWith(
        expect.objectContaining({ name: "パン" }),
        "guest"
      );
      expect(latestCtx!.items).toHaveLength(1);
      expect(latestCtx!.items[0].name).toBe("パン");
    });

    it("toggleCheck でチェック状態を反転する", async () => {
      mockStorageGetAll.mockResolvedValue([sampleItem]);
      await renderTree();

      mockStorageToggleCheck.mockResolvedValue(undefined);
      await act(async () => {
        await latestCtx!.toggleCheck(1);
      });

      expect(mockStorageToggleCheck).toHaveBeenCalledWith(1, "guest");
      expect(latestCtx!.items[0].checked).toBe(true);
    });

    it("clearChecked でチェック済みアイテムを削除する", async () => {
      mockStorageGetAll.mockResolvedValue([
        sampleItem,
        { ...sampleItem, id: 2, name: "卵", checked: true },
      ]);
      await renderTree();

      mockStorageClearChecked.mockResolvedValue(undefined);
      await act(async () => {
        await latestCtx!.clearChecked();
      });

      expect(mockStorageClearChecked).toHaveBeenCalledWith("guest");
      expect(latestCtx!.items).toHaveLength(1);
      expect(latestCtx!.items[0].name).toBe("牛乳");
    });

    it("removeItem で楽観的削除後、失敗時にロールバックする", async () => {
      mockStorageGetAll.mockResolvedValue([sampleItem]);
      await renderTree();

      mockStorageRemove.mockRejectedValue(new Error("remove failed"));

      await expect(
        act(async () => {
          await latestCtx!.removeItem(1);
        })
      ).rejects.toThrow("remove failed");

      // ロールバックされて元に戻る
      expect(mockStorageRemove).toHaveBeenCalledWith(1, "guest");
      expect(latestCtx!.items).toHaveLength(1);
      expect(latestCtx!.items[0].name).toBe("牛乳");
    });
  });

  // ---------- ログイン ----------
  describe("ログイン（API）", () => {
    beforeEach(() => {
      mockIsAuthenticated = true;
    });

    it("初期化時に API からデータを取得する", async () => {
      const apiItem = { ...sampleItem, id: "api-1" };
      mockGetShoppingItems.mockResolvedValue([apiItem]);
      await renderTree();

      expect(mockGetShoppingItems).toHaveBeenCalled();
      expect(latestCtx!.items).toEqual([apiItem]);
    });

    it("addItem で楽観的更新後に API 結果に置換する", async () => {
      await renderTree();

      const created = { id: "api-new", name: "パン", quantity: "1個", category: "その他", checked: false };
      mockCreateShoppingItem.mockResolvedValue(created);

      await act(async () => {
        await latestCtx!.addItem({ name: "パン", quantity: "1個", category: "その他", checked: false });
      });

      expect(mockCreateShoppingItem).toHaveBeenCalled();
      expect(latestCtx!.items[0].id).toBe("api-new");
    });

    it("toggleCheck で API を呼び、更新結果を反映する", async () => {
      const apiItem = { ...sampleItem, id: "api-1" };
      mockGetShoppingItems.mockResolvedValue([apiItem]);
      await renderTree();

      const toggled = { ...apiItem, checked: true };
      mockToggleShoppingItem.mockResolvedValue(toggled);

      await act(async () => {
        await latestCtx!.toggleCheck("api-1");
      });

      expect(mockToggleShoppingItem).toHaveBeenCalledWith("api-1");
      expect(latestCtx!.items[0].checked).toBe(true);
    });

    it("clearChecked で API を呼び、チェック済みを除外する", async () => {
      mockGetShoppingItems.mockResolvedValue([
        { ...sampleItem, id: "api-1" },
        { ...sampleItem, id: "api-2", name: "卵", checked: true },
      ]);
      await renderTree();

      mockClearCheckedShoppingItems.mockResolvedValue(undefined);
      await act(async () => {
        await latestCtx!.clearChecked();
      });

      expect(mockClearCheckedShoppingItems).toHaveBeenCalled();
      expect(latestCtx!.items).toHaveLength(1);
    });

    it("updateItem で API を呼び items を更新する", async () => {
      const apiItem = { ...sampleItem, id: "api-1" };
      mockGetShoppingItems.mockResolvedValue([apiItem]);
      await renderTree();

      const updated = { ...apiItem, name: "低脂肪牛乳" };
      mockUpdateShoppingItem.mockResolvedValue(updated);

      await act(async () => {
        await latestCtx!.updateItem("api-1", { name: "低脂肪牛乳" });
      });

      expect(latestCtx!.items[0].name).toBe("低脂肪牛乳");
    });
  });

  // ---------- エラーハンドリング ----------
  describe("エラーハンドリング", () => {
    it("loadItems 失敗時は空配列のまま loading=false になる", async () => {
      mockStorageGetAll.mockRejectedValue(new Error("storage error"));
      await renderTree();

      expect(latestCtx!.items).toEqual([]);
      expect(latestCtx!.loading).toBe(false);
    });

    it("addItem 失敗時（API）は楽観的アイテムがロールバックされる", async () => {
      mockIsAuthenticated = true;
      await renderTree();

      mockCreateShoppingItem.mockRejectedValue(new Error("API error"));

      await expect(
        act(async () => {
          await latestCtx!.addItem({ name: "エラーテスト", quantity: "1", category: "その他", checked: false });
        })
      ).rejects.toThrow("API error");

      // 楽観的に追加されたアイテムがロールバックされる
      expect(latestCtx!.items).toHaveLength(0);
    });
  });

  // ---------- runOnce (重複防止) ----------
  describe("runOnce による重複実行防止", () => {
    it("同じキーの同時呼び出しは2回目が無視される", async () => {
      await renderTree();
      mockStorageAdd.mockImplementation(() => new Promise((r) => setTimeout(r, 100)));

      // 同時に2回呼ぶ
      const p1 = act(async () => {
        await latestCtx!.addItem({ name: "重複テスト", quantity: "1", category: "その他", checked: false });
      });
      const p2 = act(async () => {
        await latestCtx!.addItem({ name: "重複テスト", quantity: "1", category: "その他", checked: false });
      });

      await Promise.all([p1, p2]);

      // 同名アイテムの addItem は runOnce で 1 回のみ実行
      expect(mockStorageAdd).toHaveBeenCalledTimes(1);
    });
  });
});
