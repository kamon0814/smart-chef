/** 食材スキャン要求と賞味期限の初期値計算を確認する。 */
const mockPost = jest.fn();

jest.mock("../../services/apiClient", () => ({
  apiClient: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  calculateExpiryDate,
  getDefaultExpiryDays,
  scanIngredients,
} from "../../services/scanService";

describe("services/scanService", () => {
  let warnSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("scanIngredients は渡されたbase64を使ってAPIを呼ぶ", async () => {
    const result = {
      items: [{ name: "トマト" }],
      timestamp: "2026-02-08T00:00:00.000Z",
    };
    mockPost.mockResolvedValue(result);

    await expect(
      scanIngredients("file:///tmp/test.jpg", "abc123", { reward: true })
    ).resolves.toEqual(result);

    expect(mockPost).toHaveBeenCalledWith(
      "/api/scan/ingredients",
      { image: "data:image/jpeg;base64,abc123", reward: true },
      { timeout: 90000 }
    );
  });

  it("scanIngredients はAPIエラーを再スローする", async () => {
    const error = new Error("scan failed");
    mockPost.mockRejectedValue(error);

    await expect(
      scanIngredients("file:///tmp/test.jpg", "abc123", { reward: false })
    ).rejects.toBe(error);
  });

  it("calculateExpiryDate は日数を加算する", () => {
    const result = calculateExpiryDate("2026-02-01", 5);

    expect(result.toISOString().slice(0, 10)).toBe("2026-02-06");
  });

  it("getDefaultExpiryDays は既知カテゴリと未知カテゴリを返し分ける", () => {
    expect(getDefaultExpiryDays("魚類")).toBe(2);
    expect(getDefaultExpiryDays("未知カテゴリ")).toBe(30);
  });
});
