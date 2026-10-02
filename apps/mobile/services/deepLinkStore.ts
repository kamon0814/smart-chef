/**
 * Deep Link Store (in-memory)
 * - expo-router が URL を受け取って画面遷移した後でも、画面側で元の URL を参照できるよう保持する。
 * - セッション系のURL（アクセストークン等）を含むため永続化はしない。
 */

let lastDeepLinkUrl: string | null = null;

export function setLastDeepLinkUrl(url: string) {
  if (typeof url !== "string" || !url.trim()) return;
  lastDeepLinkUrl = url;
}

export function peekLastDeepLinkUrl(): string | null {
  return lastDeepLinkUrl;
}

export function consumeLastDeepLinkUrl(): string | null {
  const url = lastDeepLinkUrl;
  lastDeepLinkUrl = null;
  return url;
}

