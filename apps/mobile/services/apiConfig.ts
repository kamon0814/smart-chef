/**
 * API Configuration
 * API URL の解決ロジックを共通化する
 */

import { logger } from "@/utils/logger";
import Constants from "expo-constants";
import { Platform } from "react-native";

function extractHost(hostUri?: string | null): string | null {
  if (!hostUri) return null;
  const normalized = hostUri.replace(/^[^:]+:\/\//, "");
  const hostPort = normalized.split("/")[0];
  return hostPort.split(":")[0] || null;
}

function getDevServerHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    // @ts-expect-error: legacy manifest fallback for older Expo
    Constants.manifest?.hostUri ||
    // @ts-expect-error: legacy manifest debugger host
    Constants.manifest?.debuggerHost ||
    Constants.expoConfig?.extra?.expoGo?.debuggerHost ||
    Constants.expoConfig?.extra?.debuggerHost;

  return extractHost(hostUri);
}

export function resolveApiUrl(): string {
  const isProduction = process.env.EXPO_PUBLIC_DEV_MODE !== "true";
  const rawEnvUrl = process.env.EXPO_PUBLIC_API_URL;

  if (!rawEnvUrl || rawEnvUrl.trim().length === 0) {
    if (isProduction) {
      const errorMessage =
        "[Security] 本番ビルドでは EXPO_PUBLIC_API_URL の設定が必須です。";
      logger.error(errorMessage);
      throw new Error(errorMessage);
    }
    return "http://localhost:3000";
  }

  const envUrl = rawEnvUrl.trim();
  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(envUrl);
  } catch {
    if (isProduction) {
      const errorMessage =
        "[Security] 本番ビルドでは EXPO_PUBLIC_API_URL に有効なURLを設定してください。";
      logger.error(errorMessage);
      throw new Error(errorMessage);
    }
  }
  const isLocalhost = parsedUrl
    ? ["localhost", "127.0.0.1", "[::1]"].includes(parsedUrl.hostname)
    : envUrl.includes("localhost") || envUrl.includes("127.0.0.1");

  if (isProduction) {
    if (isLocalhost) {
      const errorMessage =
        "[Security] 本番ビルドでは localhost を使用できません。EXPO_PUBLIC_API_URL を本番APIに設定してください。";
      logger.error(errorMessage);
      throw new Error(errorMessage);
    }

    // Validate the parsed scheme and credentials, not only a string prefix.
    if (
      parsedUrl?.protocol !== "https:" ||
      parsedUrl.username ||
      parsedUrl.password
    ) {
      const errorMessage =
        "[Security] 本番ビルドでは HTTPS を使用する必要があります。EXPO_PUBLIC_API_URL に https:// を設定してください。";
      logger.error(errorMessage);
      throw new Error(errorMessage);
    }
  }

  if (!isLocalhost) return envUrl;

  if (Platform.OS === "android" && !Constants.isDevice) {
    return envUrl
      .replace("localhost", "10.0.2.2")
      .replace("127.0.0.1", "10.0.2.2");
  }

  if (Constants.isDevice) {
    let host = getDevServerHost();
    // 開発ビルドで hostUri が取れない場合: EXPO_PUBLIC_DEV_HOST で PC の IP を指定可能
    if (!host && process.env.EXPO_PUBLIC_DEV_HOST?.trim()) {
      host = process.env.EXPO_PUBLIC_DEV_HOST.trim();
    }
    if (host) {
      return envUrl.replace("localhost", host).replace("127.0.0.1", host);
    }
    // 実機で localhost のまま → 接続できない。ログで案内
    logger.warn(
      "[API] 実機で localhost のままです。接続できない場合は .env の EXPO_PUBLIC_API_URL を PC の IP に変更（例: http://192.168.1.10:3000）、または EXPO_PUBLIC_DEV_HOST に PC の IP を設定してください。"
    );
  }

  return envUrl;
}

export const API_URL = resolveApiUrl();
