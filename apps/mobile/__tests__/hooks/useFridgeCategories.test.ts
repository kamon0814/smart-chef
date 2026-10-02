/** 冷蔵庫カテゴリの表示用アイコンと色、未知カテゴリの既定値を確認する。 */
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

import {
  getCategoryColor,
  getCategoryIcon,
} from "../../hooks/useFridgeCategories";

describe("hooks/useFridgeCategories utility functions", () => {
  it("getCategoryIcon は定義済みカテゴリのアイコンを返す", () => {
    expect(getCategoryIcon("野菜")).toBe("carrot");
    expect(getCategoryIcon("果物")).toBe("food-apple");
  });

  it("getCategoryIcon は未知カテゴリでデフォルトを返す", () => {
    expect(getCategoryIcon("未知カテゴリ")).toBe("food");
  });

  it("getCategoryColor は定義済みカテゴリの色を返す", () => {
    expect(getCategoryColor("魚")).toBe("bg-blue-500");
    expect(getCategoryColor("お菓子")).toBe("bg-pink-500");
  });

  it("getCategoryColor は未知カテゴリでデフォルト色を返す", () => {
    expect(getCategoryColor("未知カテゴリ")).toBe("bg-gray-500");
  });
});
