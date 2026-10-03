/** ネイティブでも PKCE の乱数・S256 challenge が弱い実装に退避しないことを確認する。 */
import { createHash } from "node:crypto";
import { Platform } from "react-native";
import { installNativePkceCrypto } from "../../services/pkceCrypto";

const mockGetRandomValues = jest.fn((array: Uint32Array) => array.fill(123));
const mockDigest = jest.fn(async (_algorithm: string, data: BufferSource) => {
  const bytes = ArrayBuffer.isView(data)
    ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    : new Uint8Array(data);
  return Uint8Array.from(createHash("sha256").update(bytes).digest()).buffer;
});
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  getRandomValues: (...args: [Uint32Array]) => mockGetRandomValues(...args),
  digest: (...args: [string, BufferSource]) => mockDigest(...args),
}));

describe("native PKCE crypto", () => {
  const cryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");

  beforeEach(() => {
    jest.clearAllMocks();
    (Platform as { OS: string }).OS = "ios";
    Object.defineProperty(globalThis, "crypto", { configurable: true, writable: true, value: undefined });
  });
  afterEach(() => {
    if (cryptoDescriptor) Object.defineProperty(globalThis, "crypto", cryptoDescriptor);
    else Reflect.deleteProperty(globalThis, "crypto");
  });

  it("乱数は expo-crypto を使い、SHA-256 は RFC 7636 の challenge と一致する", async () => {
    installNativePkceCrypto();
    const array = new Uint32Array(56);
    expect(globalThis.crypto.getRandomValues(array)).toBe(array);
    expect(mockGetRandomValues).toHaveBeenCalledWith(array);
    const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    const hash = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    expect(Buffer.from(hash).toString("base64url")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });

  it("既存の WebCrypto 実装を上書きしない", () => {
    const existing = { getRandomValues: jest.fn(), subtle: { digest: jest.fn() } };
    Object.defineProperty(globalThis, "crypto", { value: existing, writable: true });
    installNativePkceCrypto();
    expect(globalThis.crypto).toBe(existing);
    expect(globalThis.crypto.subtle).toBe(existing.subtle);
  });

  it("Supabase SDK が verifier を端末に保管し、S256 のコード challenge だけを URL に載せる", async () => {
    installNativePkceCrypto();
    const { GoTrueClient } = jest.requireActual("@supabase/auth-js");
    const storage = new Map<string, string>();
    const auth = new GoTrueClient({
      url: "https://supabase.example/auth/v1",
      storageKey: "pkce-test",
      storage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
      flowType: "pkce", autoRefreshToken: false, detectSessionInUrl: false,
    });
    const result = await auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: "smartchefai://auth/callback", skipBrowserRedirect: true },
    });
    const url = new URL(result.data.url);
    const storedVerifier = storage.get("pkce-test-code-verifier");
    expect(storedVerifier).toBeTruthy();
    const verifier = JSON.parse(storedVerifier!) as string;
    expect(url.searchParams.get("code_challenge_method")).toBe("s256");
    expect(url.searchParams.get("code_challenge")).toBe(createHash("sha256").update(verifier).digest("base64url"));
    expect(result.data.url).not.toContain(verifier);
    expect(url.searchParams.has("access_token")).toBe(false);
    expect(url.searchParams.has("refresh_token")).toBe(false);
  });

  it("Web ではブラウザの暗号実装を使う", () => {
    (Platform as { OS: string }).OS = "web";
    installNativePkceCrypto();
    expect(globalThis.crypto).toBeUndefined();
  });
});
