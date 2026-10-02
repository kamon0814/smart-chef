/** 利用者 JWT を Supabase Data API に渡す共通入口。利用者ごとの RLS を適用する。 */
import { getSupabaseUserClient } from "../config/supabase.js";

export type AuthContext = {
  authToken?: string;
  authProvider?: "supabase" | "legacy" | "dev";
};

/**
 * Supabase JWT では利用者のトークンを Data API に渡し、RLS を適用する。
 * 設定不足時に Prisma へ切り替えるとアクセス制御の前提が変わるため、明示的に失敗させる。
 */
export function getUserDataClient(context?: AuthContext) {
  if (context?.authProvider !== "supabase") {
    return null;
  }
  if (!context.authToken) {
    throw new Error("Supabase user token is required");
  }
  const client = getSupabaseUserClient(context.authToken);
  if (!client) {
    throw new Error("Supabase user client is not configured");
  }
  return client;
}
