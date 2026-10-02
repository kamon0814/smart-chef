/**
 * secureStorage tests
 * Secure Store / AsyncStorage フォールバック動作のテスト
 */

import { Platform } from "react-native";

// ---------- mocks ----------
const mockSecureGetItemAsync = jest.fn();
const mockSecureSetItemAsync = jest.fn();
const mockSecureDeleteItemAsync = jest.fn();
const mockSecureIsAvailableAsync = jest.fn();

jest.mock("expo-secure-store", () => ({
  getItemAsync: (...a: unknown[]) => mockSecureGetItemAsync(...a),
  setItemAsync: (...a: unknown[]) => mockSecureSetItemAsync(...a),
  deleteItemAsync: (...a: unknown[]) => mockSecureDeleteItemAsync(...a),
  isAvailableAsync: () => mockSecureIsAvailableAsync(),
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: "AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY",
}));

const mockAsyncGetItem = jest.fn();
const mockAsyncSetItem = jest.fn();
const mockAsyncRemoveItem = jest.fn();

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: (...a: unknown[]) => mockAsyncGetItem(...a),
    setItem: (...a: unknown[]) => mockAsyncSetItem(...a),
    removeItem: (...a: unknown[]) => mockAsyncRemoveItem(...a),
  },
}));

// Platform をリセットしてモジュールを再読み込みするためのヘルパー
function loadModule() {
  jest.resetModules();
  return require("../../services/secureStorage") as typeof import("../../services/secureStorage");
}

describe("services/secureStorage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("ネイティブ (SecureStore 利用可)", () => {
    let mod: ReturnType<typeof loadModule>;

    beforeEach(() => {
      (Platform as any).OS = "ios";
      mockSecureIsAvailableAsync.mockResolvedValue(true);
      mod = loadModule();
    });

    it("getItem は SecureStore.getItemAsync を呼ぶ", async () => {
      mockSecureGetItemAsync.mockResolvedValue("token-value");
      const result = await mod.getItem("auth_token");
      expect(mockSecureGetItemAsync).toHaveBeenCalledWith("auth_token");
      expect(result).toBe("token-value");
    });

    it("setItem は SecureStore.setItemAsync を keychainAccessible 付きで呼ぶ", async () => {
      mockSecureSetItemAsync.mockResolvedValue(undefined);
      await mod.setItem("auth_token", "new-token");
      expect(mockSecureSetItemAsync).toHaveBeenCalledWith(
        "auth_token",
        "new-token",
        expect.objectContaining({
          keychainAccessible: "AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY",
        })
      );
    });

    it("removeItem は SecureStore.deleteItemAsync を呼ぶ", async () => {
      mockSecureDeleteItemAsync.mockResolvedValue(undefined);
      await mod.removeItem("auth_token");
      expect(mockSecureDeleteItemAsync).toHaveBeenCalledWith("auth_token");
    });

    it("getItem で値が無い場合は null を返す", async () => {
      mockSecureGetItemAsync.mockResolvedValue(null);
      const result = await mod.getItem("missing_key");
      expect(result).toBeNull();
    });
  });

  describe("SecureStore 利用不可時の AsyncStorage フォールバック", () => {
    let mod: ReturnType<typeof loadModule>;

    beforeEach(() => {
      (Platform as any).OS = "ios";
      mockSecureIsAvailableAsync.mockResolvedValue(false);
      mod = loadModule();
    });

    it("getItem は AsyncStorage にフォールバックする", async () => {
      mockAsyncGetItem.mockResolvedValue("async-value");
      const result = await mod.getItem("key");
      expect(mockAsyncGetItem).toHaveBeenCalledWith("key");
      expect(result).toBe("async-value");
    });

    it("setItem は AsyncStorage にフォールバックする", async () => {
      mockAsyncSetItem.mockResolvedValue(undefined);
      await mod.setItem("key", "value");
      expect(mockAsyncSetItem).toHaveBeenCalledWith("key", "value");
    });

    it("removeItem は AsyncStorage にフォールバックする", async () => {
      mockAsyncRemoveItem.mockResolvedValue(undefined);
      await mod.removeItem("key");
      expect(mockAsyncRemoveItem).toHaveBeenCalledWith("key");
    });
  });

  describe("Web 環境", () => {
    let mod: ReturnType<typeof loadModule>;

    beforeEach(() => {
      (Platform as any).OS = "web";
      mod = loadModule();
    });

    it("getItem は AsyncStorage を使う", async () => {
      mockAsyncGetItem.mockResolvedValue("web-value");
      const result = await mod.getItem("key");
      expect(mockAsyncGetItem).toHaveBeenCalledWith("key");
      expect(result).toBe("web-value");
      expect(mockSecureGetItemAsync).not.toHaveBeenCalled();
    });

    it("setItem は AsyncStorage を使う", async () => {
      await mod.setItem("key", "val");
      expect(mockAsyncSetItem).toHaveBeenCalledWith("key", "val");
      expect(mockSecureSetItemAsync).not.toHaveBeenCalled();
    });

    it("removeItem は AsyncStorage を使う", async () => {
      await mod.removeItem("key");
      expect(mockAsyncRemoveItem).toHaveBeenCalledWith("key");
      expect(mockSecureDeleteItemAsync).not.toHaveBeenCalled();
    });
  });

  describe("SecureStore 例外時のフォールバック", () => {
    let mod: ReturnType<typeof loadModule>;

    beforeEach(() => {
      (Platform as any).OS = "ios";
      mockSecureIsAvailableAsync.mockRejectedValue(new Error("SecureStore crash"));
      mod = loadModule();
    });

    it("isAvailableAsync が例外を投げても AsyncStorage にフォールバックする", async () => {
      mockAsyncGetItem.mockResolvedValue("fallback");
      const result = await mod.getItem("key");
      expect(result).toBe("fallback");
      expect(mockAsyncGetItem).toHaveBeenCalledWith("key");
    });
  });
});
