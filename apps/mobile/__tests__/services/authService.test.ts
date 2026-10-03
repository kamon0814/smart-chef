/** トークン保存と Supabase セッション、各種ログイン・登録処理の境界条件を確認する。 */
interface SetupOptions {
  supabaseConfigured?: boolean;
  platform?: "ios" | "android";
  googleAvailable?: boolean;
}

function createMockResponse(options: {
  ok?: boolean;
  status?: number;
  headers?: Record<string, string>;
  jsonData?: unknown;
} = {}): Response {
  const {
    ok = true,
    status = 200,
    headers = { "content-type": "application/json" },
    jsonData = {},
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
  } as unknown as Response;
}

function createSupabaseSession(
  overrides: Partial<{
    access_token: string;
    refresh_token: string | null;
    user: {
      id: string;
      email: string;
      user_metadata: Record<string, unknown>;
    };
  }> = {}
) {
  return {
    access_token: "supabase-access",
    refresh_token: "supabase-refresh",
    user: {
      id: "sb-user-1",
      email: "sb@example.com",
      user_metadata: {},
    },
    ...overrides,
  };
}

function setupAuthService(options: SetupOptions = {}) {
  const {
    supabaseConfigured = false,
    platform = "ios",
    googleAvailable = true,
  } = options;

  jest.resetModules();

  const mockSecureStorage = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  };

  const mockSupabaseAuth = {
    getSession: jest.fn(),
    signOut: jest.fn(),
    resetPasswordForEmail: jest.fn(),
    resend: jest.fn(),
    signInWithPassword: jest.fn(),
    signUp: jest.fn(),
    refreshSession: jest.fn(),
    signInWithIdToken: jest.fn(),
    signInWithOAuth: jest.fn(),
    exchangeCodeForSession: jest.fn(),
    setSession: jest.fn(),
    updateUser: jest.fn(),
  };

  const mockSupabase = {
    auth: mockSupabaseAuth,
  };

  const mockIsSupabaseConfigured = jest.fn(() => supabaseConfigured);

  const mockGoogleSignin = {
    configure: jest.fn(),
    hasPlayServices: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
  };

  const mockAppleModule = {
    isAvailableAsync: jest.fn(),
    signInAsync: jest.fn(),
    AppleAuthenticationScope: {
      FULL_NAME: "FULL_NAME",
      EMAIL: "EMAIL",
    },
  };

  const mockWebBrowser = {
    maybeCompleteAuthSession: jest.fn(),
    openAuthSessionAsync: jest.fn(),
  };

  const mockExpoLinking = {
    parse: jest.fn(() => ({ queryParams: {} })),
  };

  const logger = {
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  jest.doMock("../../services/secureStorage", () => ({
    __esModule: true,
    ...mockSecureStorage,
  }));

  jest.doMock("../../services/supabase", () => ({
    __esModule: true,
    isSupabaseConfigured: () => mockIsSupabaseConfigured(),
    supabase: mockSupabase,
  }));

  jest.doMock("../../services/apiConfig", () => ({
    __esModule: true,
    API_URL: "http://api.test",
  }));

  if (googleAvailable) {
    jest.doMock("@react-native-google-signin/google-signin", () => ({
      __esModule: true,
      GoogleSignin: mockGoogleSignin,
    }));
  } else {
    jest.doMock("@react-native-google-signin/google-signin", () => {
      throw new Error("Google Sign In module unavailable");
    });
  }

  jest.doMock("expo-apple-authentication", () => ({
    __esModule: true,
    ...mockAppleModule,
  }));

  jest.doMock("expo-auth-session", () => ({
    __esModule: true,
    makeRedirectUri: jest.fn((options?: { path?: string }) => {
      if (options?.path === "reset-password") {
        return "smartchefai://reset-password";
      }
      return "smartchefai://auth/callback";
    }),
  }));

  jest.doMock("expo-constants", () => ({
    __esModule: true,
    default: {
      expoConfig: { scheme: "smartchefai" },
      executionEnvironment: "bare",
      appOwnership: "standalone",
    },
  }));

  jest.doMock("expo-linking", () => ({
    __esModule: true,
    ...mockExpoLinking,
  }));

  jest.doMock("expo-web-browser", () => ({
    __esModule: true,
    ...mockWebBrowser,
  }));

  jest.doMock("react-native", () => ({
    Platform: { OS: platform },
  }));

  jest.doMock("@/utils/logger", () => ({
    logger,
  }));

  const authService = require("../../services/authService") as typeof import("../../services/authService");

  return {
    authService,
    mocks: {
      secureStorage: mockSecureStorage,
      supabaseAuth: mockSupabaseAuth,
      isSupabaseConfigured: mockIsSupabaseConfigured,
      googleSignin: mockGoogleSignin,
      apple: mockAppleModule,
      webBrowser: mockWebBrowser,
      expoLinking: mockExpoLinking,
      logger,
    },
  };
}

describe("services/authService", () => {
  const mockFetch = jest.fn();
  const originalEnv = process.env;

  beforeEach(() => {
    mockFetch.mockReset();
    (globalThis as unknown as { fetch: typeof fetch }).fetch = mockFetch;
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("saveTokens は secureStorage に保存する", async () => {
    const { authService, mocks } = setupAuthService();

    await authService.saveTokens({ accessToken: "a", refreshToken: "r" } as any);

    expect(mocks.secureStorage.setItem).toHaveBeenCalledWith(
      "smart_chef_auth_tokens",
      JSON.stringify({ accessToken: "a", refreshToken: "r" })
    );
  });

  it("getTokens は Supabase セッションがあればそれを返す", async () => {
    const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

    mocks.supabaseAuth.getSession.mockResolvedValue({
      data: {
        session: {
          access_token: "supabase-access",
          refresh_token: "supabase-refresh",
          user: { id: "u1", email: "u@example.com", user_metadata: {} },
        },
      },
      error: null,
    });

    await expect(authService.getTokens()).resolves.toEqual({
      accessToken: "supabase-access",
      refreshToken: "supabase-refresh",
    });
    expect(mocks.secureStorage.getItem).not.toHaveBeenCalled();
  });

  it("getTokens は Supabase 無効時に storage から返す", async () => {
    const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

    mocks.secureStorage.getItem.mockResolvedValue(
      JSON.stringify({ accessToken: "stored-a", refreshToken: "stored-r" })
    );

    await expect(authService.getTokens()).resolves.toEqual({
      accessToken: "stored-a",
      refreshToken: "stored-r",
    });
  });

  it("removeTokens は Supabase signOut と storage 削除を実行する", async () => {
    const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

    mocks.supabaseAuth.signOut.mockResolvedValue(undefined);

    await authService.removeTokens();

    expect(mocks.supabaseAuth.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.secureStorage.removeItem).toHaveBeenCalledWith(
      "smart_chef_auth_tokens"
    );
  });

  it("configureGoogleSignIn はクライアントIDを設定する", () => {
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = "web-id";
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = "ios-id";
    const { authService, mocks } = setupAuthService();

    authService.configureGoogleSignIn();

    expect(mocks.googleSignin.configure).toHaveBeenCalledWith({
      webClientId: "web-id",
      iosClientId: "ios-id",
    });
  });

  it("isAppleSignInAvailable は iOS 以外なら false", async () => {
    const { authService, mocks } = setupAuthService({ platform: "android" });

    await expect(authService.isAppleSignInAvailable()).resolves.toBe(false);
    expect(mocks.apple.isAvailableAsync).not.toHaveBeenCalled();
  });

  it("isAppleSignInAvailable は iOS なら AppleAuthentication を使う", async () => {
    const { authService, mocks } = setupAuthService({ platform: "ios" });

    mocks.apple.isAvailableAsync.mockResolvedValue(true);

    await expect(authService.isAppleSignInAvailable()).resolves.toBe(true);
    expect(mocks.apple.isAvailableAsync).toHaveBeenCalledTimes(1);
  });

  it("requestPasswordReset は trim したメールを送信する", async () => {
    const { authService } = setupAuthService({ supabaseConfigured: false });

    mockFetch.mockResolvedValue(createMockResponse({ ok: true }));

    await authService.requestPasswordReset("  test@example.com  ");

    expect(mockFetch).toHaveBeenCalledWith(
      "http://api.test/api/auth/forgot-password",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "test@example.com" }),
      })
    );
  });

  it("resendVerificationEmail はバックエンド経路で trim したメールを送信する", async () => {
    const { authService } = setupAuthService({ supabaseConfigured: false });

    mockFetch.mockResolvedValue(createMockResponse({ ok: true }));

    await authService.resendVerificationEmail("  verify@example.com  ");

    expect(mockFetch).toHaveBeenCalledWith(
      "http://api.test/api/auth/resend-verification",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "verify@example.com" }),
      })
    );
  });

  it("resendVerificationEmail はバックエンド失敗時にメッセージを投げる", async () => {
    const { authService } = setupAuthService({ supabaseConfigured: false });

    mockFetch.mockResolvedValue(
      createMockResponse({
        ok: false,
        status: 400,
        jsonData: { error: "確認メールの再送に失敗しました(詳細)" },
      })
    );

    await expect(
      authService.resendVerificationEmail("verify@example.com")
    ).rejects.toThrow("確認メールの再送に失敗しました(詳細)");
  });

  it("signInWithEmail はバックエンド成功レスポンスを返す", async () => {
    const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

    mockFetch.mockResolvedValue(
      createMockResponse({
        ok: true,
        jsonData: {
          success: true,
          data: {
            user: { id: "u1", email: "u@example.com", name: "User" },
            tokens: { accessToken: "a", refreshToken: "r" },
          },
        },
      })
    );

    await expect(authService.signInWithEmail("u@example.com", "pass")).resolves.toEqual({
      ok: true,
      user: { id: "u1", email: "u@example.com", name: "User" },
      tokens: { accessToken: "a", refreshToken: "r" },
    });

    expect(mocks.secureStorage.setItem).toHaveBeenCalled();
  });

  it("signOut は refreshToken があればログアウトAPIを呼んで削除する", async () => {
    const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

    mocks.secureStorage.getItem.mockResolvedValue(
      JSON.stringify({ accessToken: "a", refreshToken: "r" })
    );
    mockFetch.mockResolvedValue(createMockResponse({ ok: true }));

    await authService.signOut();

    expect(mockFetch).toHaveBeenCalledWith(
      "http://api.test/api/auth/logout",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ refreshToken: "r" }),
      })
    );
    expect(mocks.secureStorage.removeItem).toHaveBeenCalledWith(
      "smart_chef_auth_tokens"
    );
  });

  it("refreshAccessToken は成功時に新トークンを保存して返す", async () => {
    const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

    mocks.secureStorage.getItem.mockResolvedValue(
      JSON.stringify({ accessToken: "old-a", refreshToken: "old-r" })
    );
    mockFetch.mockResolvedValue(
      createMockResponse({
        ok: true,
        jsonData: {
          success: true,
          data: { accessToken: "new-a", refreshToken: "new-r" },
        },
      })
    );

    await expect(authService.refreshAccessToken()).resolves.toEqual({
      accessToken: "new-a",
      refreshToken: "new-r",
    });
    expect(mocks.secureStorage.setItem).toHaveBeenCalled();
  });

  it("ensureValidToken は /me が401なら refresh を試みる", async () => {
    const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

    mocks.secureStorage.getItem
      .mockResolvedValueOnce(JSON.stringify({ accessToken: "a", refreshToken: "r" }))
      .mockResolvedValueOnce(JSON.stringify({ accessToken: "a", refreshToken: "r" }));

    mockFetch
      .mockResolvedValueOnce(createMockResponse({ ok: false, status: 401 }))
      .mockResolvedValueOnce(
        createMockResponse({
          ok: true,
          jsonData: {
            success: true,
            data: { accessToken: "new-a", refreshToken: "new-r" },
          },
        })
      );

    await expect(authService.ensureValidToken()).resolves.toBe(true);
  });

  describe("Google Sign In", () => {
    it.each([
      "smartchefai://auth/callback#access_token=stolen&refresh_token=stolen-refresh",
      "smartchefai://auth/callback?code=valid&access_token=stolen",
      "smartchefai://auth/callback",
      "evilapp://auth/callback?code=valid",
      "smartchefai://other/callback?code=valid",
    ])("危険な OAuth コールバックを拒否する: %s", async (url) => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });
      mocks.supabaseAuth.signInWithOAuth.mockResolvedValue({
        data: { url: "https://supabase.example/google-oauth" }, error: null,
      });
      mocks.webBrowser.openAuthSessionAsync.mockResolvedValue({ type: "success", url });

      await expect(authService.signInWithGoogle()).rejects.toThrow();
      expect(mocks.supabaseAuth.setSession).not.toHaveBeenCalled();
      expect(mocks.supabaseAuth.exchangeCodeForSession).not.toHaveBeenCalled();
      expect(mocks.supabaseAuth.getSession).not.toHaveBeenCalled();
      expect(mocks.secureStorage.setItem).not.toHaveBeenCalled();
    });

    it("PKCE 交換に失敗したら既存セッションをログイン成功と扱わない", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });
      mocks.supabaseAuth.signInWithOAuth.mockResolvedValue({
        data: { url: "https://supabase.example/google-oauth" }, error: null,
      });
      mocks.webBrowser.openAuthSessionAsync.mockResolvedValue({
        type: "success", url: "smartchefai://auth/callback?code=replayed-code",
      });
      mocks.supabaseAuth.exchangeCodeForSession.mockResolvedValue({
        data: { session: null }, error: { message: "invalid verifier" },
      });
      await expect(authService.signInWithGoogle()).rejects.toThrow("invalid verifier");
      expect(mocks.supabaseAuth.getSession).not.toHaveBeenCalled();
      expect(mocks.secureStorage.setItem).not.toHaveBeenCalled();
    });

    it("configureGoogleSignIn は Google モジュールが無くても例外にならない", () => {
      const { authService, mocks } = setupAuthService({ googleAvailable: false });

      expect(() => authService.configureGoogleSignIn()).not.toThrow();
      expect(mocks.logger.debug).toHaveBeenCalledWith(
        "Google Sign In is not available (Expo Go)"
      );
    });

    it("signInWithGoogle は Expo Go では利用不可エラーを返す", async () => {
      const { authService } = setupAuthService({ googleAvailable: false });

      await expect(authService.signInWithGoogle()).rejects.toThrow("Expo Go");
    });

    it("signInWithGoogle は ID トークン欠落時に失敗する", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

      mocks.googleSignin.hasPlayServices.mockResolvedValue(undefined);
      mocks.googleSignin.signIn.mockResolvedValue({ data: {} });

      await expect(authService.signInWithGoogle()).rejects.toThrow(
        "Google IDトークンが取得できませんでした"
      );
    });

    it("signInWithGoogle は Supabase 成功時にユーザーとトークンを返す", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });
      const session = createSupabaseSession({
        access_token: "google-a",
        refresh_token: "google-r",
        user: {
          id: "google-user",
          email: "google@example.com",
          user_metadata: { full_name: "Google User" },
        },
      });

      mocks.supabaseAuth.signInWithOAuth.mockResolvedValue({
        data: { url: "https://supabase.example/google-oauth" },
        error: null,
      });
      mocks.webBrowser.openAuthSessionAsync.mockResolvedValue({
        type: "success",
        url: "smartchefai://auth/callback?code=oauth-code",
      });
      mocks.supabaseAuth.exchangeCodeForSession.mockResolvedValue({
        data: { session },
        error: null,
      });
      mockFetch.mockResolvedValue(
        createMockResponse({
          ok: true,
          jsonData: {
            success: true,
            data: {
              id: "api-google-user",
              email: "google@example.com",
              name: "API Google User",
            },
          },
        })
      );

      await expect(authService.signInWithGoogle()).resolves.toEqual({
        user: {
          id: "api-google-user",
          email: "google@example.com",
          name: "API Google User",
        },
        tokens: {
          accessToken: "google-a",
          refreshToken: "google-r",
        },
      });

      expect(mocks.supabaseAuth.signInWithOAuth).toHaveBeenCalledWith({
        provider: "google",
        options: expect.objectContaining({
          redirectTo: expect.any(String),
          skipBrowserRedirect: true,
          queryParams: { prompt: "select_account" },
        }),
      });
      expect(mocks.webBrowser.openAuthSessionAsync).toHaveBeenCalledWith(
        "https://supabase.example/google-oauth",
        expect.any(String)
      );
      expect(mocks.supabaseAuth.exchangeCodeForSession).toHaveBeenCalledWith("oauth-code");
      expect(mocks.supabaseAuth.setSession).not.toHaveBeenCalled();
      expect(mocks.secureStorage.setItem).toHaveBeenCalled();
    });

    it("signInWithGoogle は Supabase Provider 未設定メッセージをマップする", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

      mocks.supabaseAuth.signInWithOAuth.mockResolvedValue({
        data: null,
        error: { message: "Provider google is not enabled" },
      });

      await expect(authService.signInWithGoogle()).rejects.toThrow(
        "Googleログインが有効化されていません。"
      );
    });

    it("signInWithGoogle は 429 の場合 RateLimitError を投げる", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

      mocks.googleSignin.hasPlayServices.mockResolvedValue(undefined);
      mocks.googleSignin.signIn.mockResolvedValue({ data: { idToken: "google-id-token" } });
      mockFetch.mockResolvedValue(
        createMockResponse({
          ok: false,
          status: 429,
          headers: { "retry-after": "90" },
          jsonData: { message: "Too many requests" },
        })
      );

      await expect(authService.signInWithGoogle()).rejects.toMatchObject({
        name: "RateLimitError",
        retryAfter: 90,
        message: "Too many requests",
      });
    });
  });

  describe("PKCE password recovery", () => {
    it("type パラメータのないコード付きリセットリンクでパスワードを更新する", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });
      const url = "smartchefai://reset-password?code=recovery-code";
      mocks.supabaseAuth.exchangeCodeForSession.mockResolvedValue({
        data: { session: createSupabaseSession(), redirectType: "PASSWORD_RECOVERY" },
        error: null,
      });
      mocks.supabaseAuth.updateUser.mockResolvedValue({ error: null });

      expect(authService.isPasswordRecoveryLink(url)).toBe(true);
      await authService.resetPasswordFromRecoveryLink(url, "NewPassword123");
      expect(mocks.supabaseAuth.exchangeCodeForSession).toHaveBeenCalledWith("recovery-code");
      expect(mocks.supabaseAuth.updateUser).toHaveBeenCalledWith({ password: "NewPassword123" });
    });

    it("通常の OAuth コードをリセット用途に流用できない", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });
      mocks.supabaseAuth.exchangeCodeForSession.mockResolvedValue({
        data: { session: createSupabaseSession(), redirectType: null }, error: null,
      });
      await expect(authService.resetPasswordFromRecoveryLink(
        "smartchefai://reset-password?code=oauth-code&type=recovery", "NewPassword123"
      )).rejects.toThrow("リセットリンクが無効");
      expect(mocks.supabaseAuth.updateUser).not.toHaveBeenCalled();
      expect(mocks.secureStorage.setItem).not.toHaveBeenCalled();
      expect(mocks.supabaseAuth.signOut).toHaveBeenCalled();
    });

    it.each([
      "smartchefai://reset-password#type=recovery&access_token=old&refresh_token=old",
      "smartchefai://reset-password?type=recovery",
      "evilapp://reset-password?code=recovery",
      "smartchefai://auth/callback?code=recovery&type=recovery",
    ])("不正なリセットリンクを拒否する: %s", async (url) => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });
      expect(authService.isPasswordRecoveryLink(url)).toBe(false);
      await expect(authService.resetPasswordFromRecoveryLink(url, "NewPassword123"))
        .rejects.toThrow("リセットリンクが無効");
      expect(mocks.supabaseAuth.updateUser).not.toHaveBeenCalled();
      expect(mocks.supabaseAuth.exchangeCodeForSession).not.toHaveBeenCalled();
    });
  });

  describe("Apple Sign In", () => {
    it("signInWithApple は Identity トークン欠落時に失敗する", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

      mocks.apple.signInAsync.mockResolvedValue({ identityToken: null });

      await expect(authService.signInWithApple()).rejects.toThrow(
        "Apple Identityトークンが取得できませんでした"
      );
    });

    it("signInWithApple は キャンセル時に専用メッセージを返す", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

      mocks.apple.signInAsync.mockRejectedValue({ code: "ERR_REQUEST_CANCELED" });

      await expect(authService.signInWithApple()).rejects.toThrow(
        "Apple Sign Inがキャンセルされました"
      );
    });

    it("signInWithApple は Supabase に nonce を渡して認証する", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });
      const session = createSupabaseSession({
        access_token: "apple-a",
        refresh_token: "apple-r",
        user: {
          id: "apple-user",
          email: "apple@example.com",
          user_metadata: { given_name: "Apple" },
        },
      });

      mocks.apple.signInAsync.mockResolvedValue({
        identityToken: "apple-id-token",
        nonce: "apple-nonce",
      });
      mocks.supabaseAuth.signInWithIdToken.mockResolvedValue({
        data: { session },
        error: null,
      });

      await expect(authService.signInWithApple()).resolves.toEqual({
        user: {
          id: "apple-user",
          email: "apple@example.com",
          name: "Apple",
        },
        tokens: {
          accessToken: "apple-a",
          refreshToken: "apple-r",
        },
      });

      expect(mocks.supabaseAuth.signInWithIdToken).toHaveBeenCalledWith({
        provider: "apple",
        token: "apple-id-token",
        nonce: "apple-nonce",
      });
    });

    it("signInWithApple はバックエンド 429 の場合 RateLimitError を投げる", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

      mocks.apple.signInAsync.mockResolvedValue({
        identityToken: "apple-id-token",
        authorizationCode: "auth-code",
        user: "apple-user-id",
      });
      mockFetch.mockResolvedValue(
        createMockResponse({
          ok: false,
          status: 429,
          headers: { "retry-after": "60" },
          jsonData: { error: "Too many apple requests" },
        })
      );

      await expect(authService.signInWithApple()).rejects.toMatchObject({
        name: "RateLimitError",
        retryAfter: 60,
        message: "Too many apple requests",
      });
    });
  });

  describe("Email auth flow", () => {
    it("requestPasswordReset は Supabase 経路で trim したメールを使う", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

      mocks.supabaseAuth.resetPasswordForEmail.mockResolvedValue({ error: null });
      await authService.requestPasswordReset("  reset@example.com  ");

      expect(mocks.supabaseAuth.resetPasswordForEmail).toHaveBeenCalledWith(
        "reset@example.com",
        { redirectTo: "smartchefai://reset-password" }
      );
    });

    it("resendVerificationEmail は Supabase 経路で trim したメールを使う", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

      mocks.supabaseAuth.resend.mockResolvedValue({ error: null });
      await authService.resendVerificationEmail("  verify@example.com  ");

      expect(mocks.supabaseAuth.resend).toHaveBeenCalledWith({
        type: "signup",
        email: "verify@example.com",
      });
    });

    it("signInWithEmail は Supabase エラーを結果で返す", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

      mocks.supabaseAuth.signInWithPassword.mockResolvedValue({
        data: {},
        error: { message: "invalid credentials" },
      });

      await expect(
        authService.signInWithEmail("user@example.com", "bad-pass")
      ).resolves.toEqual({
        ok: false,
        message: "invalid credentials",
      });
    });

    it("signInWithEmail は Supabase 成功時に API ユーザーを優先する", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });
      const session = createSupabaseSession({
        access_token: "supa-a",
        refresh_token: "supa-r",
        user: {
          id: "sb-user",
          email: "sb@example.com",
          user_metadata: { name: "Supabase User" },
        },
      });
      const supabaseUser = {
        id: "sb-user",
        email: "sb@example.com",
        user_metadata: { name: "Supabase User" },
      };

      mocks.supabaseAuth.signInWithPassword.mockResolvedValue({
        data: { session, user: supabaseUser },
        error: null,
      });
      mockFetch.mockResolvedValue(
        createMockResponse({
          ok: true,
          jsonData: {
            success: true,
            data: { id: "api-user", email: "api@example.com", name: "API User" },
          },
        })
      );

      await expect(authService.signInWithEmail("sb@example.com", "pass")).resolves.toEqual({
        ok: true,
        user: { id: "api-user", email: "api@example.com", name: "API User" },
        tokens: { accessToken: "supa-a", refreshToken: "supa-r" },
      });
    });

    it("signInWithEmail はバックエンドで user 欠落時に /me で補完する", async () => {
      const { authService } = setupAuthService({ supabaseConfigured: false });

      mockFetch
        .mockResolvedValueOnce(
          createMockResponse({
            ok: true,
            jsonData: {
              success: true,
              data: { tokens: { accessToken: "a", refreshToken: "r" } },
            },
          })
        )
        .mockResolvedValueOnce(
          createMockResponse({
            ok: true,
            jsonData: {
              success: true,
              data: { id: "me-1", email: "me@example.com", name: "Me User" },
            },
          })
        );

      await expect(authService.signInWithEmail("me@example.com", "pass")).resolves.toEqual({
        ok: true,
        user: { id: "me-1", email: "me@example.com", name: "Me User" },
        tokens: { accessToken: "a", refreshToken: "r" },
      });
    });

    it("signInWithEmail は不正なトークンを保存しない", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });
      mockFetch.mockResolvedValue(
        createMockResponse({
          jsonData: {
            success: true,
            data: {
              user: { id: "u1", email: "u@example.com", name: "User" },
              tokens: { accessToken: 123, refreshToken: "r" },
            },
          },
        })
      );

      await expect(authService.signInWithEmail("u@example.com", "pass")).resolves.toEqual({
        ok: false,
        message: "ログインのレスポンスが不正です",
      });
      expect(mocks.secureStorage.setItem).not.toHaveBeenCalled();
    });

    it("signInWithEmail は /me が不正ならトークンを保存しない", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });
      mockFetch
        .mockResolvedValueOnce(
          createMockResponse({
            jsonData: {
              success: true,
              data: { tokens: { accessToken: "a", refreshToken: "r" } },
            },
          })
        )
        .mockResolvedValueOnce(
          createMockResponse({
            jsonData: { success: true, data: { id: "u1", name: "No email" } },
          })
        );

      await expect(authService.signInWithEmail("u@example.com", "pass")).resolves.toEqual({
        ok: false,
        message: "ユーザー情報の取得に失敗しました",
      });
      expect(mocks.secureStorage.setItem).not.toHaveBeenCalled();
    });

    it("signInWithEmail はバックエンド失敗時にメッセージを返す", async () => {
      const { authService } = setupAuthService({ supabaseConfigured: false });

      mockFetch.mockResolvedValue(
        createMockResponse({
          ok: false,
          status: 401,
          jsonData: { message: "ログインに失敗しました(詳細)" },
        })
      );

      await expect(authService.signInWithEmail("user@example.com", "bad")).resolves.toEqual({
        ok: false,
        message: "ログインに失敗しました(詳細)",
      });
    });
  });

  describe("Sign up and session lifecycle", () => {
    it("signUpWithEmail は Supabase 成功時に確認メール情報を返す", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

      mocks.supabaseAuth.signUp.mockResolvedValue({
        data: { user: { email: "registered@example.com" } },
        error: null,
      });

      await expect(
        authService.signUpWithEmail("  registered@example.com  ", "Pass1234", "Reg User")
      ).resolves.toEqual({
        email: "registered@example.com",
        requiresEmailVerification: true,
        emailSent: true,
      });
      expect(mocks.supabaseAuth.signUp).toHaveBeenCalledWith({
        email: "registered@example.com",
        password: "Pass1234",
        options: { data: { name: "Reg User", full_name: "Reg User" } },
      });
    });

    it("signUpWithEmail はバックエンドレスポンスを正規化する", async () => {
      const { authService } = setupAuthService({ supabaseConfigured: false });

      mockFetch.mockResolvedValue(
        createMockResponse({
          ok: true,
          jsonData: {
            success: true,
            data: {
              email: "created@example.com",
              requiresEmailVerification: true,
              emailSent: 0,
            },
          },
        })
      );

      await expect(
        authService.signUpWithEmail("created@example.com", "Pass1234", "New User")
      ).resolves.toEqual({
        email: "created@example.com",
        requiresEmailVerification: true,
        emailSent: false,
      });
    });

    it("refreshAccessToken は Supabase 成功時に新トークンを返す", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

      mocks.supabaseAuth.refreshSession.mockResolvedValue({
        data: {
          session: createSupabaseSession({
            access_token: "new-access",
            refresh_token: "new-refresh",
          }),
        },
        error: null,
      });

      await expect(authService.refreshAccessToken()).resolves.toEqual({
        accessToken: "new-access",
        refreshToken: "new-refresh",
      });
      expect(mocks.secureStorage.setItem).toHaveBeenCalled();
    });

    it("refreshAccessToken はバックエンド失敗時にトークン削除して null を返す", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

      mocks.secureStorage.getItem.mockResolvedValue(
        JSON.stringify({ accessToken: "old-a", refreshToken: "old-r" })
      );
      mockFetch.mockResolvedValue(createMockResponse({ ok: false, status: 401 }));

      await expect(authService.refreshAccessToken()).resolves.toBeNull();
      expect(mocks.secureStorage.removeItem).toHaveBeenCalledWith(
        "smart_chef_auth_tokens"
      );
    });

    it("ensureValidToken は Supabase セッションがあれば true を返す", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

      mocks.supabaseAuth.getSession.mockResolvedValue({
        data: { session: createSupabaseSession() },
        error: null,
      });

      await expect(authService.ensureValidToken()).resolves.toBe(true);
    });
  });

  describe("Account deletion and current user", () => {
    it("deleteAccount は未ログイン時にエラー", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

      mocks.secureStorage.getItem.mockResolvedValue(null);
      await expect(authService.deleteAccount()).rejects.toThrow("ログインしていません");
    });

    it("deleteAccount は成功時にトークンを削除して Google サインアウトする", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

      mocks.secureStorage.getItem.mockResolvedValue(
        JSON.stringify({ accessToken: "a", refreshToken: "r" })
      );
      mockFetch.mockResolvedValue(createMockResponse({ ok: true }));

      await authService.deleteAccount();

      expect(mockFetch).toHaveBeenCalledWith(
        "http://api.test/api/auth/account",
        expect.objectContaining({
          method: "DELETE",
          headers: expect.objectContaining({
            Authorization: "Bearer a",
          }),
        })
      );
      expect(mocks.secureStorage.removeItem).toHaveBeenCalledWith(
        "smart_chef_auth_tokens"
      );
      expect(mocks.googleSignin.signOut).toHaveBeenCalledTimes(1);
    });

    it("getCurrentUser は Supabase セッション時に API ユーザーを優先する", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

      mocks.supabaseAuth.getSession.mockResolvedValue({
        data: {
          session: createSupabaseSession({
            access_token: "token-a",
            refresh_token: "token-r",
            user: {
              id: "sb-1",
              email: "sb@example.com",
              user_metadata: { full_name: "SB User" },
            },
          }),
        },
        error: null,
      });
      mockFetch.mockResolvedValue(
        createMockResponse({
          ok: true,
          jsonData: {
            success: true,
            data: { id: "api-1", email: "api@example.com", name: "API Name" },
          },
        })
      );

      await expect(authService.getCurrentUser()).resolves.toEqual({
        id: "api-1",
        email: "api@example.com",
        name: "API Name",
      });
    });

    it("getCurrentUser は Supabase API 失敗時にセッションユーザーへフォールバックする", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: true });

      mocks.supabaseAuth.getSession.mockResolvedValue({
        data: {
          session: createSupabaseSession({
            user: {
              id: "sb-2",
              email: "fallback@example.com",
              user_metadata: { given_name: "Fallback" },
            },
          }),
        },
        error: null,
      });
      mockFetch.mockResolvedValue(createMockResponse({ ok: false, status: 500 }));

      await expect(authService.getCurrentUser()).resolves.toEqual({
        id: "sb-2",
        email: "fallback@example.com",
        name: "Fallback",
      });
    });

    it("getCurrentUser はバックエンド経路で無効レスポンス時に null を返しトークンを削除する", async () => {
      const { authService, mocks } = setupAuthService({ supabaseConfigured: false });

      mocks.secureStorage.getItem.mockResolvedValue(
        JSON.stringify({ accessToken: "a", refreshToken: "r" })
      );
      mockFetch
        .mockResolvedValueOnce(createMockResponse({ ok: true }))
        .mockResolvedValueOnce(
          createMockResponse({
            ok: true,
            jsonData: { success: false },
          })
        );

      await expect(authService.getCurrentUser()).resolves.toBeNull();
      expect(mocks.secureStorage.removeItem).toHaveBeenCalledWith(
        "smart_chef_auth_tokens"
      );
    });
  });
});
