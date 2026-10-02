/**
 * Validation Utilities Unit Tests
 *
 * バリデーション関数のテスト
 */

import {
  calculatePasswordStrength,
  validateCategory,
  validateEmail,
  validateExpiryDate,
  validateFoodItemForm,
  validateFoodItemName,
  validateLoginForm,
  validateName,
  validatePassword,
  validateQuantity,
  validateRegisterForm,
} from "../../utils/validation";

describe("validation", () => {
  describe("validateEmail", () => {
    it("有効なメールアドレスを受け入れる", () => {
      expect(validateEmail("test@example.com").isValid).toBe(true);
      expect(validateEmail("user.name+tag@example.co.jp").isValid).toBe(true);
    });

    it("無効なメールアドレスを拒否する", () => {
      expect(validateEmail("").isValid).toBe(false);
      expect(validateEmail("invalid").isValid).toBe(false);
      expect(validateEmail("@example.com").isValid).toBe(false);
      expect(validateEmail("test@").isValid).toBe(false);
    });

    it("エラーメッセージを返す", () => {
      const result = validateEmail("");
      expect(result.isValid).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe("validatePassword", () => {
    it("有効なパスワードを受け入れる", () => {
      const result = validatePassword("Password123");
      expect(result.isValid).toBe(true);
      expect(result.strength).toBeDefined();
    });

    it("短いパスワードを拒否する", () => {
      const result = validatePassword("Pass1");
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("8文字以上");
    });

    it("大文字が必要な場合にチェックする", () => {
      const result = validatePassword("password123");
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("大文字");
    });

    it("小文字が必要な場合にチェックする", () => {
      const result = validatePassword("PASSWORD123");
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("小文字");
    });

    it("数字が必要な場合にチェックする", () => {
      const result = validatePassword("Password");
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("数字");
    });
  });

  describe("calculatePasswordStrength", () => {
    it("弱いパスワードを判定する", () => {
      expect(calculatePasswordStrength("pass")).toBe("weak");
      expect(calculatePasswordStrength("12345678")).toBe("weak");
    });

    it("中程度のパスワードを判定する", () => {
      expect(calculatePasswordStrength("Password1")).toBe("medium");
      expect(calculatePasswordStrength("pass1234")).toBe("medium");
    });

    it("強いパスワードを判定する", () => {
      expect(calculatePasswordStrength("Password123!")).toBe("strong");
      expect(calculatePasswordStrength("MyP@ssw0rd2024")).toBe("strong");
    });
  });

  describe("validateName", () => {
    it("有効な名前を受け入れる", () => {
      expect(validateName("田中太郎").isValid).toBe(true);
      expect(validateName("John Doe").isValid).toBe(true);
    });

    it("空の名前を拒否する", () => {
      const result = validateName("");
      expect(result.isValid).toBe(false);
      expect(result.error).toBeDefined();
    });

    it("長すぎる名前を拒否する", () => {
      const longName = "あ".repeat(51);
      const result = validateName(longName);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("50文字以下");
    });
  });

  describe("validateFoodItemName", () => {
    it("有効な食材名を受け入れる", () => {
      expect(validateFoodItemName("トマト").isValid).toBe(true);
      expect(validateFoodItemName("牛乳").isValid).toBe(true);
    });

    it("空の食材名を拒否する", () => {
      expect(validateFoodItemName("").isValid).toBe(false);
    });

    it("長すぎる食材名を拒否する", () => {
      const longName = "あ".repeat(51);
      expect(validateFoodItemName(longName).isValid).toBe(false);
    });
  });

  describe("validateQuantity", () => {
    it("有効な数量を受け入れる", () => {
      expect(validateQuantity("1個").isValid).toBe(true);
      expect(validateQuantity("500g").isValid).toBe(true);
      expect(validateQuantity("2パック").isValid).toBe(true);
    });

    it("空の数量を拒否する", () => {
      expect(validateQuantity("").isValid).toBe(false);
    });

    it("長すぎる数量を拒否する", () => {
      const longQuantity = "あ".repeat(21);
      expect(validateQuantity(longQuantity).isValid).toBe(false);
    });
  });

  describe("validateExpiryDate", () => {
    it("有効な賞味期限を受け入れる", () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);
      expect(validateExpiryDate(futureDate.toISOString()).isValid).toBe(true);
    });

    it("空の賞味期限を拒否する", () => {
      expect(validateExpiryDate("").isValid).toBe(false);
    });

    it("古すぎる日付を拒否する", () => {
      const veryOldDate = new Date();
      veryOldDate.setFullYear(veryOldDate.getFullYear() - 2);
      const result = validateExpiryDate(veryOldDate.toISOString());
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("古すぎます");
    });

    it("遠すぎる日付を拒否する", () => {
      const veryFarDate = new Date();
      veryFarDate.setFullYear(veryFarDate.getFullYear() + 11);
      const result = validateExpiryDate(veryFarDate.toISOString());
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("遠すぎます");
    });
  });

  describe("validateCategory", () => {
    it("有効なカテゴリーを受け入れる", () => {
      expect(validateCategory("野菜").isValid).toBe(true);
      expect(validateCategory("果物").isValid).toBe(true);
    });

    it("空のカテゴリーを拒否する", () => {
      expect(validateCategory("").isValid).toBe(false);
    });
  });

  describe("validateFoodItemForm", () => {
    it("有効なフォームデータを受け入れる", () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);

      const result = validateFoodItemForm({
        name: "トマト",
        quantity: "3個",
        category: "野菜",
        expiry: futureDate.toISOString(),
      });

      expect(result.isValid).toBe(true);
      expect(Object.keys(result.errors)).toHaveLength(0);
    });

    it("無効なフォームデータのエラーを返す", () => {
      const result = validateFoodItemForm({
        name: "",
        quantity: "",
        category: "",
        expiry: "",
      });

      expect(result.isValid).toBe(false);
      expect(result.errors.name).toBeDefined();
      expect(result.errors.quantity).toBeDefined();
      expect(result.errors.category).toBeDefined();
      expect(result.errors.expiry).toBeDefined();
    });
  });

  describe("validateLoginForm", () => {
    it("有効なログインフォームを受け入れる", () => {
      const result = validateLoginForm({
        email: "test@example.com",
        password: "password123",
      });

      expect(result.isValid).toBe(true);
      expect(Object.keys(result.errors)).toHaveLength(0);
    });

    it("無効なメールアドレスを検出する", () => {
      const result = validateLoginForm({
        email: "invalid",
        password: "password123",
      });

      expect(result.isValid).toBe(false);
      expect(result.errors.email).toBeDefined();
    });

    it("空のパスワードを検出する", () => {
      const result = validateLoginForm({
        email: "test@example.com",
        password: "",
      });

      expect(result.isValid).toBe(false);
      expect(result.errors.password).toBeDefined();
    });
  });

  describe("validateRegisterForm", () => {
    it("有効な登録フォームを受け入れる", () => {
      const result = validateRegisterForm({
        name: "田中太郎",
        email: "test@example.com",
        password: "Password123",
        confirmPassword: "Password123",
      });

      expect(result.isValid).toBe(true);
      expect(Object.keys(result.errors)).toHaveLength(0);
    });

    it("パスワードが一致しない場合を検出する", () => {
      const result = validateRegisterForm({
        name: "田中太郎",
        email: "test@example.com",
        password: "Password123",
        confirmPassword: "DifferentPassword123",
      });

      expect(result.isValid).toBe(false);
      expect(result.errors.confirmPassword).toContain("一致しません");
    });

    it("複数のエラーを検出する", () => {
      const result = validateRegisterForm({
        name: "",
        email: "invalid",
        password: "weak",
        confirmPassword: "different",
      });

      expect(result.isValid).toBe(false);
      expect(result.errors.name).toBeDefined();
      expect(result.errors.email).toBeDefined();
      expect(result.errors.password).toBeDefined();
      expect(result.errors.confirmPassword).toBeDefined();
    });
  });
});
