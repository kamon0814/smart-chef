/**
 * Expiry Helpers Unit Tests
 */

import {
  EXPIRY_THRESHOLDS,
  filterByExpiryStatus,
  getDaysUntilExpiry,
  getExpiryBadgeText,
  getExpiryColor,
  getExpiryLabel,
  getExpiryStatus,
  getExpirySummary,
  groupByExpiryStatus,
  sortByExpiry,
} from "../../utils/expiryHelpers";
import { setI18nLocale } from "../../i18n";

describe("expiryHelpers", () => {
  // 基準日をモック
  const mockToday = new Date("2026-02-03T00:00:00");

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(mockToday);
    setI18nLocale("ja");
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("getExpiryStatus", () => {
    it("期限切れの場合、expiredを返す", () => {
      const expiredDate = new Date("2026-02-01").toISOString();
      expect(getExpiryStatus(expiredDate)).toBe("expired");
    });

    it("期限間近（3日以内）の場合、expiring_soonを返す", () => {
      const soonDate = new Date("2026-02-05").toISOString(); // 2日後
      expect(getExpiryStatus(soonDate)).toBe("expiring_soon");
    });

    it("期限間近の閾値ちょうど（3日後）でもexpiring_soonを返す", () => {
      const thresholdDate = new Date("2026-02-06").toISOString(); // 3日後
      expect(getExpiryStatus(thresholdDate)).toBe("expiring_soon");
    });

    it("余裕がある場合、freshを返す", () => {
      const freshDate = new Date("2026-02-10").toISOString(); // 7日後
      expect(getExpiryStatus(freshDate)).toBe("fresh");
    });

    it("今日が期限の場合、expiring_soonを返す", () => {
      const todayDate = new Date("2026-02-03").toISOString();
      expect(getExpiryStatus(todayDate)).toBe("expiring_soon");
    });
  });

  describe("getDaysUntilExpiry", () => {
    it("期限までの日数を正しく計算する", () => {
      const futureDate = new Date("2026-02-10").toISOString(); // 7日後
      expect(getDaysUntilExpiry(futureDate)).toBe(7);
    });

    it("期限切れの場合、負の日数を返す", () => {
      const pastDate = new Date("2026-02-01").toISOString(); // 2日前
      expect(getDaysUntilExpiry(pastDate)).toBe(-2);
    });

    it("今日が期限の場合、0を返す", () => {
      const todayDate = new Date("2026-02-03").toISOString();
      expect(getDaysUntilExpiry(todayDate)).toBe(0);
    });
  });

  describe("getExpiryLabel", () => {
    it("期限切れの場合、適切なラベルを返す", () => {
      const pastDate = new Date("2026-02-01").toISOString();
      expect(getExpiryLabel(pastDate)).toBe("2日期限切れ");
    });

    it("今日が期限の場合、'今日まで'を返す", () => {
      const todayDate = new Date("2026-02-03").toISOString();
      expect(getExpiryLabel(todayDate)).toBe("今日まで");
    });

    it("明日が期限の場合、'明日まで'を返す", () => {
      const tomorrowDate = new Date("2026-02-04").toISOString();
      expect(getExpiryLabel(tomorrowDate)).toBe("明日まで");
    });

    it("2日以上先の場合、'あとX日'を返す", () => {
      const futureDate = new Date("2026-02-10").toISOString();
      expect(getExpiryLabel(futureDate)).toBe("あと7日");
    });
  });

  describe("getExpiryColor", () => {
    it("期限切れの場合、赤色を返す", () => {
      expect(getExpiryColor("expired", "bg")).toBe("bg-red-500");
      expect(getExpiryColor("expired", "text")).toBe("text-red-500");
    });

    it("期限間近の場合、黄色を返す", () => {
      expect(getExpiryColor("expiring_soon", "bg")).toBe("bg-yellow-500");
    });

    it("新鮮な場合、緑色を返す", () => {
      expect(getExpiryColor("fresh", "bg")).toBe("bg-green-500");
    });
  });

  describe("getExpiryBadgeText", () => {
    it("各ステータスに対応するバッジテキストを返す", () => {
      const expiredDate = new Date("2026-02-01").toISOString();
      expect(getExpiryBadgeText(expiredDate)).toBe("期限切れ");

      const soonDate = new Date("2026-02-05").toISOString();
      expect(getExpiryBadgeText(soonDate)).toBe("期限間近");

      const freshDate = new Date("2026-02-10").toISOString();
      expect(getExpiryBadgeText(freshDate)).toBe("新鮮");
    });
  });

  describe("sortByExpiry", () => {
    const items = [
      { id: 1, name: "Item 1", expiry: "2026-02-10" },
      { id: 2, name: "Item 2", expiry: "2026-02-05" },
      { id: 3, name: "Item 3", expiry: "2026-02-08" },
    ];

    it("昇順でソートする（デフォルト）", () => {
      const sorted = sortByExpiry(items);
      expect(sorted[0].id).toBe(2);
      expect(sorted[1].id).toBe(3);
      expect(sorted[2].id).toBe(1);
    });

    it("降順でソートする", () => {
      const sorted = sortByExpiry(items, "desc");
      expect(sorted[0].id).toBe(1);
      expect(sorted[1].id).toBe(3);
      expect(sorted[2].id).toBe(2);
    });
  });

  describe("filterByExpiryStatus", () => {
    const items = [
      { id: 1, name: "Expired", expiry: "2026-02-01" },
      { id: 2, name: "Soon", expiry: "2026-02-05" },
      { id: 3, name: "Fresh", expiry: "2026-02-10" },
    ];

    it("期限切れアイテムをフィルタする", () => {
      const filtered = filterByExpiryStatus(items, "expired");
      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe(1);
    });

    it("期限間近アイテムをフィルタする", () => {
      const filtered = filterByExpiryStatus(items, "expiring_soon");
      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe(2);
    });

    it("新鮮なアイテムをフィルタする", () => {
      const filtered = filterByExpiryStatus(items, "fresh");
      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe(3);
    });
  });

  describe("groupByExpiryStatus", () => {
    const items = [
      { id: 1, name: "Expired 1", expiry: "2026-02-01" },
      { id: 2, name: "Expired 2", expiry: "2026-01-30" },
      { id: 3, name: "Soon", expiry: "2026-02-05" },
      { id: 4, name: "Fresh 1", expiry: "2026-02-10" },
      { id: 5, name: "Fresh 2", expiry: "2026-02-15" },
    ];

    it("ステータス別にグループ化する", () => {
      const grouped = groupByExpiryStatus(items);

      expect(grouped.expired).toHaveLength(2);
      expect(grouped.expiring_soon).toHaveLength(1);
      expect(grouped.fresh).toHaveLength(2);
    });
  });

  describe("getExpirySummary", () => {
    const items = [
      { id: 1, name: "Expired 1", expiry: "2026-02-01" },
      { id: 2, name: "Expired 2", expiry: "2026-01-30" },
      { id: 3, name: "Soon", expiry: "2026-02-05" },
      { id: 4, name: "Fresh 1", expiry: "2026-02-10" },
      { id: 5, name: "Fresh 2", expiry: "2026-02-15" },
    ];

    it("サマリーを正しく計算する", () => {
      const summary = getExpirySummary(items);

      expect(summary.expired).toBe(2);
      expect(summary.expiringSoon).toBe(1);
      expect(summary.fresh).toBe(2);
      expect(summary.total).toBe(5);
    });

    it("空の配列に対して正しく動作する", () => {
      const summary = getExpirySummary([]);

      expect(summary.expired).toBe(0);
      expect(summary.expiringSoon).toBe(0);
      expect(summary.fresh).toBe(0);
      expect(summary.total).toBe(0);
    });
  });

  describe("EXPIRY_THRESHOLDS", () => {
    it("閾値が正しく定義されている", () => {
      expect(EXPIRY_THRESHOLDS.URGENT).toBe(3);
      expect(EXPIRY_THRESHOLDS.WARNING).toBe(5);
    });
  });
});
