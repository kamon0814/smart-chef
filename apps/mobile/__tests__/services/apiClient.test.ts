/** API クライアントの認証ヘッダー、401 処理、リクエストとレスポンスを確認する。 */
import {
  ApiError,
  NetworkError,
  RateLimitError,
  UnauthorizedError,
} from "../../utils/errors";

const mockGetAuthTokens = jest.fn();
const mockRemoveAuthTokens = jest.fn();
const mockStorageGetItem = jest.fn();
const mockStorageSetItem = jest.fn();
const mockStorageRemoveItem = jest.fn();

jest.mock("../../services/authService", () => ({
  getTokens: (...args: unknown[]) => mockGetAuthTokens(...args),
  removeTokens: (...args: unknown[]) => mockRemoveAuthTokens(...args),
}));

jest.mock("../../services/secureStorage", () => ({
  getItem: (...args: unknown[]) => mockStorageGetItem(...args),
  setItem: (...args: unknown[]) => mockStorageSetItem(...args),
  removeItem: (...args: unknown[]) => mockStorageRemoveItem(...args),
}));

jest.mock("../../services/apiConfig", () => ({
  API_URL: "http://api.test",
}));

jest.mock("@/utils/logger", () => ({
  logger: {
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

import {
  ApiClient,
  getTokens as getStoredTokens,
  removeTokens as clearStoredTokens,
  saveTokens as saveStoredTokens,
} from "../../services/apiClient";

interface MockResponseOptions {
  ok?: boolean;
  status?: number;
  headers?: Record<string, string>;
  jsonData?: unknown;
  textData?: string;
}

function createMockResponse(options: MockResponseOptions = {}): Response {
  const {
    ok = true,
    status = 200,
    headers = { "content-type": "application/json" },
    jsonData,
    textData = "",
  } = options;

  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  );

  return {
    ok,
    status,
    headers: {
      get: (key: string) => normalizedHeaders[key.toLowerCase()] ?? null,
    } as Headers,
    json: jest.fn(async () => jsonData),
    text: jest.fn(async () => textData),
  } as unknown as Response;
}

describe("services/apiClient", () => {
  const mockFetch = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockFetch.mockReset();
    mockGetAuthTokens.mockReset();
    mockRemoveAuthTokens.mockReset();
    mockStorageGetItem.mockReset();
    mockStorageSetItem.mockReset();
    mockStorageRemoveItem.mockReset();
    (globalThis as unknown as { fetch: typeof fetch }).fetch = mockFetch;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("ApiClient request/response", () => {
    it("GET時にAuthorizationヘッダーを付与する", async () => {
      const client = new ApiClient("http://api.test", true);
      mockGetAuthTokens.mockResolvedValue({
        accessToken: "token-123",
        refreshToken: "refresh-123",
      });
      mockFetch.mockResolvedValue(
        createMockResponse({ jsonData: { success: true, data: { id: "u1" } } })
      );

      const result = await client.get<{ id: string }>("/api/me");

      expect(result).toEqual({ id: "u1" });
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith(
        "http://api.test/api/me",
        expect.objectContaining({
          method: "GET",
          headers: expect.objectContaining({
            Authorization: "Bearer token-123",
          }),
        })
      );
    });

    it("skipAuth=true のときAuthorizationヘッダーを付与しない", async () => {
      const client = new ApiClient("http://api.test", true);
      mockFetch.mockResolvedValue(
        createMockResponse({ jsonData: { success: true, data: { ok: true } } })
      );

      await client.get("/api/ping", { skipAuth: true });

      expect(mockGetAuthTokens).not.toHaveBeenCalled();
      expect(mockFetch).toHaveBeenCalledWith(
        "http://api.test/api/ping",
        expect.objectContaining({
          headers: expect.not.objectContaining({
            Authorization: expect.any(String),
          }),
        })
      );
    });

    it("401レスポンス時はトークンを削除してUnauthorizedErrorを投げる", async () => {
      const client = new ApiClient("http://api.test", true);
      mockFetch.mockResolvedValue(
        createMockResponse({
          ok: false,
          status: 401,
          jsonData: { message: "unauthorized" },
        })
      );

      await expect(
        client.get("/api/private", { skipAuth: true })
      ).rejects.toBeInstanceOf(UnauthorizedError);
      expect(mockRemoveAuthTokens).toHaveBeenCalledTimes(1);
    });

    it("429レスポンス時はRetry-Afterを含むRateLimitErrorを投げる", async () => {
      const client = new ApiClient("http://api.test", true);
      mockFetch.mockResolvedValue(
        createMockResponse({
          ok: false,
          status: 429,
          headers: {
            "content-type": "application/json",
            "retry-after": "120",
          },
          jsonData: { message: "Too many requests" },
        })
      );

      await expect(
        client.get("/api/limit", { skipAuth: true })
      ).rejects.toMatchObject({
        name: "RateLimitError",
        retryAfter: 120,
      });
    });

    it("success:true かつ data未定義のJSONは空配列を返す", async () => {
      const client = new ApiClient("http://api.test", true);
      mockFetch.mockResolvedValue(
        createMockResponse({
          jsonData: { success: true, message: "ok" },
        })
      );

      const result = await client.get("/api/list", { skipAuth: true });

      expect(result).toEqual([]);
    });

    it("レスポンスJSON自体が配列の場合はそのまま返す", async () => {
      const client = new ApiClient("http://api.test", true);
      const list = [{ id: 1 }, { id: 2 }];
      mockFetch.mockResolvedValue(
        createMockResponse({
          jsonData: list,
        })
      );

      const result = await client.get<typeof list>("/api/list", {
        skipAuth: true,
      });

      expect(result).toEqual(list);
    });

    it("非JSONレスポンスはtextを返す", async () => {
      const client = new ApiClient("http://api.test", true);
      mockFetch.mockResolvedValue(
        createMockResponse({
          headers: { "content-type": "text/plain" },
          textData: "pong",
        })
      );

      const result = await client.get<string>("/api/ping", { skipAuth: true });

      expect(result).toBe("pong");
    });

    it("POSTはデフォルトで非冪等リトライしない", async () => {
      const client = new ApiClient("http://api.test", true);
      mockFetch.mockRejectedValue(new Error("Network request failed"));

      await expect(
        client.post("/api/items", { name: "x" }, { retries: 2 })
      ).rejects.toBeInstanceOf(NetworkError);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it("GETはネットワークエラー時に再試行する", async () => {
      const client = new ApiClient("http://api.test", true);

      mockFetch
        .mockRejectedValueOnce(new Error("Network request failed"))
        .mockResolvedValueOnce(
          createMockResponse({
            jsonData: { success: true, data: { ok: true } },
          })
        );

      await expect(
        client.get<{ ok: boolean }>("/api/retry", {
          skipAuth: true,
          retries: 3,
        })
      ).resolves.toEqual({ ok: true });
      expect(mockFetch).toHaveBeenCalledTimes(2);
    }, 20000);

    it("success:false のJSONはApiErrorを投げる", async () => {
      const client = new ApiClient("http://api.test", true);
      mockFetch.mockResolvedValue(
        createMockResponse({
          jsonData: {
            success: false,
            message: "application error",
          },
        })
      );

      await expect(
        client.get("/api/fail", { skipAuth: true })
      ).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("storage helpers", () => {
    it("saveTokensはsecureStorageにJSONで保存する", async () => {
      await saveStoredTokens({ accessToken: "a", refreshToken: "b" });

      expect(mockStorageSetItem).toHaveBeenCalledWith(
        "@smart_chef:auth_tokens",
        JSON.stringify({ accessToken: "a", refreshToken: "b" })
      );
    });

    it("getTokensは保存済みJSONを返す", async () => {
      mockStorageGetItem.mockResolvedValue(
        JSON.stringify({ accessToken: "a", refreshToken: "b" })
      );

      await expect(getStoredTokens()).resolves.toEqual({
        accessToken: "a",
        refreshToken: "b",
      });
    });

    it("getTokensは読み込み失敗時にnullを返す", async () => {
      mockStorageGetItem.mockRejectedValue(new Error("storage failed"));

      await expect(getStoredTokens()).resolves.toBeNull();
    });

    it("removeTokensはsecureStorageから削除する", async () => {
      await clearStoredTokens();

      expect(mockStorageRemoveItem).toHaveBeenCalledWith(
        "@smart_chef:auth_tokens"
      );
    });
  });
});
