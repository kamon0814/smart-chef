/**
 * Supabase Client
 * 認証・DB・Storage は Supabase に一本化するためのクライアント
 */

import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import "react-native-url-polyfill/auto";
import * as secureStorage from "./secureStorage";
import { installNativePkceCrypto } from "./pkceCrypto";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

function createSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) return null;
  installNativePkceCrypto();
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      // URL には一度限りの認可コードだけを渡し、端末内の verifier と交換する。
      flowType: "pkce",
      storage:
        Platform.OS !== "web"
          ? {
              getItem: secureStorage.getItem,
              setItem: secureStorage.setItem,
              removeItem: secureStorage.removeItem,
            }
          : undefined,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Supabase が未設定の場合は null（従来の API 認証のみのとき）
 */
export const supabase = createSupabaseClient();

export const isSupabaseConfigured = (): boolean =>
  !!(supabaseUrl && supabaseAnonKey);
