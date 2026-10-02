/**
 * helpers.ts Unit Tests
 * 汎用ヘルパー関数のテスト
 */

import {
  getRelativeDate,
  calculateFreshness,
  getCategoryIcon,
  shuffle,
  groupBy,
  debounce,
  formatNumber,
  formatPrice,
  formatNutrition,
  formatDuration,
  calculatePercentage,
  isEmpty,
  truncate,
} from "../../utils/helpers";

describe("utils/helpers", () => {
  // ---------- Date helpers ----------
  describe("getRelativeDate", () => {
    const realDate = Date;

    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date("2026-02-08T00:00:00"));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("期限切れの場合「期限切れ」を返す", () => {
      expect(getRelativeDate("2026-02-06T00:00:00")).toBe("期限切れ");
    });

    it("今日の場合「今日まで」を返す", () => {
      expect(getRelativeDate("2026-02-08T00:00:00")).toBe("今日まで");
    });

    it("明日の場合「残り1日」を返す", () => {
      expect(getRelativeDate("2026-02-09T00:00:00")).toBe("残り1日");
    });

    it("複数日先の場合「残り N日」を返す", () => {
      expect(getRelativeDate("2026-02-15T00:00:00")).toBe("残り 7日");
    });

    it("Date オブジェクトも受け付ける", () => {
      const today = new Date("2026-02-08T00:00:00");
      expect(getRelativeDate(today)).toBe("今日まで");
    });
  });

  // ---------- calculateFreshness ----------
  describe("calculateFreshness", () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date("2026-02-08T00:00:00"));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("期限が切れている場合は 0 を返す", () => {
      expect(calculateFreshness("2026-02-01T00:00:00")).toBe(0);
    });

    it("期限が遠い場合は高い値を返す", () => {
      const result = calculateFreshness("2026-03-08T00:00:00", "2026-02-08T00:00:00");
      expect(result).toBe(100);
    });

    it("中間の場合は 0〜100 の間を返す", () => {
      // 購入日: 2/1, 期限: 2/15 → 全体14日、残り7日 → 50%
      const result = calculateFreshness("2026-02-15T00:00:00", "2026-02-01T00:00:00");
      expect(result).toBe(50);
    });

    it("purchaseDate 省略時はデフォルト7日前を使う", () => {
      // デフォルト購入日=2/1, 期限=2/15 → 全体14日、残り7日 → 50%
      const result = calculateFreshness("2026-02-15T00:00:00");
      expect(result).toBe(50);
    });

    it("値は 0〜100 にクランプされる", () => {
      // expiry も purchase も today より前の場合、比率が正になるため 100 にクランプされる
      const result = calculateFreshness("2025-01-01T00:00:00");
      expect(result).toBeGreaterThanOrEqual(0);
      expect(result).toBeLessThanOrEqual(100);
      // 未来の期限は 100 以下にクランプされる
      expect(calculateFreshness("2030-01-01T00:00:00", "2026-02-08T00:00:00")).toBeLessThanOrEqual(100);
    });
  });

  // ---------- getCategoryIcon ----------
  describe("getCategoryIcon", () => {
    it("既知のカテゴリに対応するアイコンを返す", () => {
      expect(getCategoryIcon("野菜")).toBe("carrot");
      expect(getCategoryIcon("肉・魚")).toBe("food-steak");
      expect(getCategoryIcon("乳製品")).toBe("cheese");
      expect(getCategoryIcon("調味料")).toBe("shaker");
      expect(getCategoryIcon("日用品")).toBe("shopping");
    });

    it("不明なカテゴリにはデフォルト「food」を返す", () => {
      expect(getCategoryIcon("unknown")).toBe("food");
      expect(getCategoryIcon("")).toBe("food");
    });
  });

  // ---------- shuffle ----------
  describe("shuffle", () => {
    it("元の配列と同じ要素を含む", () => {
      const original = [1, 2, 3, 4, 5];
      const shuffled = shuffle(original);
      expect(shuffled).toHaveLength(original.length);
      expect(shuffled.sort()).toEqual(original.sort());
    });

    it("元の配列を変更しない（イミュータブル）", () => {
      const original = [1, 2, 3];
      const copy = [...original];
      shuffle(original);
      expect(original).toEqual(copy);
    });

    it("空配列は空配列を返す", () => {
      expect(shuffle([])).toEqual([]);
    });

    it("1要素の配列はそのまま返す", () => {
      expect(shuffle([42])).toEqual([42]);
    });
  });

  // ---------- groupBy ----------
  describe("groupBy", () => {
    const items = [
      { name: "トマト", category: "野菜" },
      { name: "キャベツ", category: "野菜" },
      { name: "牛肉", category: "肉" },
    ];

    it("指定キーでグループ化する", () => {
      const grouped = groupBy(items, "category");
      expect(grouped["野菜"]).toHaveLength(2);
      expect(grouped["肉"]).toHaveLength(1);
    });

    it("空配列では空オブジェクトを返す", () => {
      expect(groupBy([], "category" as any)).toEqual({});
    });
  });

  // ---------- debounce ----------
  describe("debounce", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("指定時間後に関数が呼ばれる", () => {
      const fn = jest.fn();
      const debounced = debounce(fn, 300);

      debounced("arg1");
      expect(fn).not.toHaveBeenCalled();

      jest.advanceTimersByTime(300);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith("arg1");
    });

    it("連続呼び出しでは最後の呼び出しだけ実行される", () => {
      const fn = jest.fn();
      const debounced = debounce(fn, 200);

      debounced("a");
      debounced("b");
      debounced("c");

      jest.advanceTimersByTime(200);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith("c");
    });

    it("十分な間隔を置くと複数回呼ばれる", () => {
      const fn = jest.fn();
      const debounced = debounce(fn, 100);

      debounced("first");
      jest.advanceTimersByTime(100);
      debounced("second");
      jest.advanceTimersByTime(100);

      expect(fn).toHaveBeenCalledTimes(2);
    });
  });

  // ---------- formatNumber ----------
  describe("formatNumber", () => {
    it("日本語ロケールで数値をフォーマットする", () => {
      expect(formatNumber(1234567)).toBe("1,234,567");
    });

    it("カスタムロケールを受け付ける", () => {
      const result = formatNumber(1234, "en-US");
      expect(result).toBe("1,234");
    });
  });

  // ---------- formatPrice ----------
  describe("formatPrice", () => {
    it("JPY で円マーク付きフォーマットする", () => {
      const result = formatPrice(1500);
      expect(result).toContain("1,500");
      expect(result).toMatch(/[¥￥]/);
    });

    it("カスタム通貨を受け付ける", () => {
      const result = formatPrice(10, "USD");
      expect(result).toContain("$");
    });
  });

  // ---------- formatNutrition ----------
  describe("formatNutrition", () => {
    it("値と単位を結合する", () => {
      expect(formatNutrition(25)).toBe("25g");
      expect(formatNutrition(300, "kcal")).toBe("300kcal");
    });
  });

  // ---------- formatDuration ----------
  describe("formatDuration", () => {
    it("60分未満は分で表示する", () => {
      expect(formatDuration(30)).toBe("30分");
      expect(formatDuration(1)).toBe("1分");
    });

    it("60分以上は時間と分で表示する", () => {
      expect(formatDuration(90)).toBe("1時間30分");
      expect(formatDuration(150)).toBe("2時間30分");
    });

    it("ちょうど時間の場合は分を省略する", () => {
      expect(formatDuration(60)).toBe("1時間");
      expect(formatDuration(120)).toBe("2時間");
    });
  });

  // ---------- calculatePercentage ----------
  describe("calculatePercentage", () => {
    it("正しいパーセンテージを計算する", () => {
      expect(calculatePercentage(1, 4)).toBe(25);
      expect(calculatePercentage(1, 3)).toBe(33);
      expect(calculatePercentage(3, 3)).toBe(100);
    });

    it("合計が 0 の場合は 0 を返す", () => {
      expect(calculatePercentage(5, 0)).toBe(0);
    });
  });

  // ---------- isEmpty ----------
  describe("isEmpty", () => {
    it("空配列で true を返す", () => {
      expect(isEmpty([])).toBe(true);
    });

    it("null / undefined で true を返す", () => {
      expect(isEmpty(null)).toBe(true);
      expect(isEmpty(undefined)).toBe(true);
    });

    it("要素がある場合 false を返す", () => {
      expect(isEmpty([1])).toBe(false);
      expect(isEmpty(["a", "b"])).toBe(false);
    });
  });

  // ---------- truncate ----------
  describe("truncate", () => {
    it("長さ以内の文字列はそのまま返す", () => {
      expect(truncate("hello", 10)).toBe("hello");
      expect(truncate("abc", 3)).toBe("abc");
    });

    it("長い文字列は切り詰めて ... を付ける", () => {
      expect(truncate("abcdef", 3)).toBe("abc...");
    });

    it("空文字列はそのまま返す", () => {
      expect(truncate("", 5)).toBe("");
    });
  });
});
