/**
 * Supabase Client
 * 認証・DB・Storage は Supabase に一本化するためのクライアント
 */

import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import "react-native-url-polyfill/auto";
import * as secureStorage from "./secureStorage";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

function createSupabaseClient() {
  if (!supabaseUrl || !supabaseAnonKey) return null;
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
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
