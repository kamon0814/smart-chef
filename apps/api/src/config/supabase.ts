/**
 * Supabase Clients
 * - Admin: service role key (管理操作用)
 * - User: anon key + bearer token (RLS 適用)
 */

import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env.js";

let supabaseAdmin: SupabaseClient | null = null;

/**
 * Supabase Admin クライアントを取得
 * 環境変数が未設定の場合は null を返す
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!env.supabase.url || !env.supabase.serviceKey) {
    return null;
  }

  if (!supabaseAdmin) {
    supabaseAdmin = createClient(env.supabase.url, env.supabase.serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  return supabaseAdmin;
}

/**
 * Supabase User クライアントを取得（RLS 適用）
 * auth token が無い場合は null を返す
 */
export function getSupabaseUserClient(
  authToken: string
): SupabaseClient | null {
  if (!env.supabase.url || !env.supabase.anonKey || !authToken) {
    return null;
  }

  return createClient(env.supabase.url, env.supabase.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    },
  });
}

/**
 * Supabase が設定されているかチェック
 */
export function isSupabaseConfigured(): boolean {
  return !!(env.supabase.url && env.supabase.serviceKey);
}

/**
 * Supabase anon client が使えるかチェック
 */
export function isSupabaseUserConfigured(): boolean {
  return !!(env.supabase.url && env.supabase.anonKey);
}
