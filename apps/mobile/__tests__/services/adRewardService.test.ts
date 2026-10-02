/**
 * adRewardService tests
 * 広告リワードの追加・消費・復元・1日上限のテスト
 */

const mockGetItem = jest.fn();
const mockSetItem = jest.fn();

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: (...a: unknown[]) => mockGetItem(...a),
    setItem: (...a: unknown[]) => mockSetItem(...a),
  },
}));

import {
  AD_DAILY_LIMIT,
  addPendingScanReward,
  addPendingRecipeReward,
  consumePendingScanReward,
  consumePendingRecipeReward,
  hasPendingScanReward,
  hasPendingRecipeReward,
  getRemainingAdWatchesForScan,
  getRemainingAdWatchesForRecipe,
  restorePendingScanReward,
  restorePendingRecipeReward,
} from "../../services/adRewardService";

// JST の今日のキーを取得（テスト用）
function getTodayKeyJST(): string {
  const now = new Date();
  const jstTime = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return jstTime.toISOString().slice(0, 10);
}

describe("services/adRewardService", () => {
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetItem.mockResolvedValue(null);
    mockSetItem.mockResolvedValue(undefined);
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it("AD_DAILY_LIMIT は 2 である", () => {
    expect(AD_DAILY_LIMIT).toBe(2);
  });

  // ---------- hasPending ----------
  describe("hasPendingScanReward / hasPendingRecipeReward", () => {
    it("リワードが 0 の場合 false を返す", async () => {
      mockGetItem.mockResolvedValue("0");
      expect(await hasPendingScanReward()).toBe(false);
    });

    it("リワードが 1 以上の場合 true を返す", async () => {
      mockGetItem.mockResolvedValue("1");
      expect(await hasPendingScanReward()).toBe(true);
    });

    it("null の場合 false を返す", async () => {
      mockGetItem.mockResolvedValue(null);
      expect(await hasPendingRecipeReward()).toBe(false);
    });

    it("例外時は false を返す", async () => {
      mockGetItem.mockRejectedValue(new Error("storage error"));
      expect(await hasPendingScanReward()).toBe(false);
    });
  });

  // ---------- getRemainingAdWatches ----------
  describe("getRemainingAdWatchesForScan", () => {
    it("データがない場合は上限を返す", async () => {
      const result = await getRemainingAdWatchesForScan();
      expect(result).toEqual({ remaining: AD_DAILY_LIMIT, limit: AD_DAILY_LIMIT });
    });

    it("今日1回視聴済みの場合 remaining=1 を返す", async () => {
      const today = getTodayKeyJST();
      mockGetItem.mockResolvedValue(JSON.stringify({ date: today, count: 1 }));

      const result = await getRemainingAdWatchesForScan();
      expect(result).toEqual({ remaining: 1, limit: AD_DAILY_LIMIT });
    });

    it("今日2回視聴済みの場合 remaining=0 を返す", async () => {
      const today = getTodayKeyJST();
      mockGetItem.mockResolvedValue(JSON.stringify({ date: today, count: 2 }));

      const result = await getRemainingAdWatchesForScan();
      expect(result).toEqual({ remaining: 0, limit: AD_DAILY_LIMIT });
    });

    it("昨日のデータの場合はリセットされて上限を返す", async () => {
      mockGetItem.mockResolvedValue(JSON.stringify({ date: "2025-01-01", count: 2 }));

      const result = await getRemainingAdWatchesForScan();
      expect(result).toEqual({ remaining: AD_DAILY_LIMIT, limit: AD_DAILY_LIMIT });
      // リセット書き込みが行われる
      expect(mockSetItem).toHaveBeenCalled();
    });

    it("例外時は上限を返す", async () => {
      mockGetItem.mockRejectedValue(new Error("read error"));
      const result = await getRemainingAdWatchesForRecipe();
      expect(result).toEqual({ remaining: AD_DAILY_LIMIT, limit: AD_DAILY_LIMIT });
    });
  });

  // ---------- addPending ----------
  describe("addPendingScanReward", () => {
    it("初回追加で true を返し、カウンターとリワードを書き込む", async () => {
      // dailyカウンター: null, リワード: null
      mockGetItem
        .mockResolvedValueOnce(null)   // daily counter
        .mockResolvedValueOnce(null);  // pending reward

      const result = await addPendingScanReward();
      expect(result).toBe(true);

      // daily counter に count=1 を書き込み
      expect(mockSetItem).toHaveBeenCalledWith(
        "@smart_chef:scan_ads_daily",
        expect.stringContaining('"count":1')
      );
      // pending reward に "1" を書き込み
      expect(mockSetItem).toHaveBeenCalledWith(
        "@smart_chef:pending_scan_reward",
        "1"
      );
    });

    it("1日上限に達している場合は false を返す", async () => {
      const today = getTodayKeyJST();
      mockGetItem.mockResolvedValue(JSON.stringify({ date: today, count: 2 }));

      const result = await addPendingScanReward();
      expect(result).toBe(false);
    });

    it("ignoreDailyLimit=true の場合は上限を無視して追加する", async () => {
      const today = getTodayKeyJST();
      mockGetItem
        .mockResolvedValueOnce(JSON.stringify({ date: today, count: 2 }))
        .mockResolvedValueOnce("0");

      const result = await addPendingScanReward({ ignoreDailyLimit: true });
      expect(result).toBe(true);
    });

    it("例外時は false を返す", async () => {
      mockGetItem.mockRejectedValue(new Error("storage error"));
      const result = await addPendingScanReward();
      expect(result).toBe(false);
    });
  });

  describe("addPendingRecipeReward", () => {
    it("初回追加で true を返す", async () => {
      mockGetItem
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      const result = await addPendingRecipeReward();
      expect(result).toBe(true);
    });

    it("1日上限に達している場合は false を返す", async () => {
      const today = getTodayKeyJST();
      mockGetItem.mockResolvedValue(JSON.stringify({ date: today, count: 2 }));

      const result = await addPendingRecipeReward();
      expect(result).toBe(false);
    });
  });

  // ---------- consume ----------
  describe("consumePendingScanReward", () => {
    it("リワードがある場合は true を返し、1 減らす", async () => {
      mockGetItem.mockResolvedValue("2");

      const result = await consumePendingScanReward();
      expect(result).toBe(true);
      expect(mockSetItem).toHaveBeenCalledWith(
        "@smart_chef:pending_scan_reward",
        "1"
      );
    });

    it("リワードが 0 の場合は false を返す", async () => {
      mockGetItem.mockResolvedValue("0");
      expect(await consumePendingScanReward()).toBe(false);
    });

    it("null の場合は false を返す", async () => {
      mockGetItem.mockResolvedValue(null);
      expect(await consumePendingScanReward()).toBe(false);
    });
  });

  describe("consumePendingRecipeReward", () => {
    it("リワードがある場合は true を返し、1 減らす", async () => {
      mockGetItem.mockResolvedValue("1");

      const result = await consumePendingRecipeReward();
      expect(result).toBe(true);
      expect(mockSetItem).toHaveBeenCalledWith(
        "@smart_chef:pending_recipe_reward",
        "0"
      );
    });

    it("リワードが 0 の場合は false を返す", async () => {
      mockGetItem.mockResolvedValue("0");
      expect(await consumePendingRecipeReward()).toBe(false);
    });
  });

  // ---------- restore ----------
  describe("restorePendingScanReward", () => {
    it("リワードを 1 増やして true を返す", async () => {
      mockGetItem.mockResolvedValue("0");

      const result = await restorePendingScanReward();
      expect(result).toBe(true);
      expect(mockSetItem).toHaveBeenCalledWith(
        "@smart_chef:pending_scan_reward",
        "1"
      );
    });

    it("例外時は false を返す", async () => {
      mockGetItem.mockRejectedValue(new Error("error"));
      expect(await restorePendingScanReward()).toBe(false);
    });
  });

  describe("restorePendingRecipeReward", () => {
    it("リワードを 1 増やして true を返す", async () => {
      mockGetItem.mockResolvedValue("2");

      const result = await restorePendingRecipeReward();
      expect(result).toBe(true);
      expect(mockSetItem).toHaveBeenCalledWith(
        "@smart_chef:pending_recipe_reward",
        "3"
      );
    });

    it("例外時は false を返す", async () => {
      mockGetItem.mockRejectedValue(new Error("error"));
      expect(await restorePendingRecipeReward()).toBe(false);
    });
  });
});
