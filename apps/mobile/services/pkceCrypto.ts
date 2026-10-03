/** Supabase PKCE に必要な乱数と SHA-256 を、ネイティブでも暗号実装で提供する。 */
import { CryptoDigestAlgorithm, digest, getRandomValues } from "expo-crypto";
import { Platform } from "react-native";
import "fast-text-encoding";

export function installNativePkceCrypto(): void {
  if (Platform.OS === "web") return;

  const crypto = globalThis.crypto ?? ({} as Crypto);
  if (!crypto.getRandomValues) {
    Object.defineProperty(crypto, "getRandomValues", { value: getRandomValues });
  }
  if (!crypto.subtle) {
    // Supabase が plain challenge に退避しないよう、必要な digest のみを補う。
    Object.defineProperty(crypto, "subtle", {
      value: {
        async digest(algorithm: AlgorithmIdentifier, data: BufferSource) {
          const name = typeof algorithm === "string" ? algorithm : algorithm.name;
          if (name.toUpperCase() !== "SHA-256") {
            throw new Error("Unsupported PKCE digest algorithm");
          }
          return digest(CryptoDigestAlgorithm.SHA256, data);
        },
      },
    });
  }
  globalThis.crypto ??= crypto;
  if (typeof TextEncoder === "undefined") {
    throw new Error("PKCE requires TextEncoder");
  }
}
