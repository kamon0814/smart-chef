/** 認証リンクのトークン露出を防ぐ PKCE 設定を固定する。 */
const mockCreateClient = jest.fn((..._args: unknown[]) => ({ auth: {} }));
const mockInstallNativePkceCrypto = jest.fn();
jest.mock("@supabase/supabase-js", () => ({ createClient: (...args: unknown[]) => mockCreateClient(...args) }));
jest.mock("../../services/pkceCrypto", () => ({ installNativePkceCrypto: () => mockInstallNativePkceCrypto() }));
jest.mock("../../services/secureStorage", () => ({ getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() }));
jest.mock("react-native-url-polyfill/auto", () => ({}));

it("Supabase はトークンの自動 URL 取り込みを無効にし、PKCE を使用する", () => {
  const originalEnv = process.env;
  try {
    process.env = { ...originalEnv, EXPO_PUBLIC_SUPABASE_URL: "https://supabase.example", EXPO_PUBLIC_SUPABASE_ANON_KEY: "public-key" };
    jest.isolateModules(() => require("../../services/supabase"));
    expect(mockInstallNativePkceCrypto).toHaveBeenCalled();
    expect(mockCreateClient).toHaveBeenCalledWith("https://supabase.example", "public-key", expect.objectContaining({
      auth: expect.objectContaining({ flowType: "pkce", detectSessionInUrl: false }),
    }));
  } finally {
    process.env = originalEnv;
  }
});
