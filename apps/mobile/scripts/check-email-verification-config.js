#!/usr/bin/env node

/**
 * Backend のメール認証設定状態を /health で検証する。
 * 失敗時は終了コード 1 を返すため、CI でも利用できる。
 */

function normalizeBaseUrl(raw) {
  return raw.replace(/\/+$/, "");
}

async function main() {
  const baseUrl = normalizeBaseUrl(
    process.env.EMAIL_CHECK_BASE_URL ||
      process.env.EXPO_PUBLIC_API_URL ||
      "http://127.0.0.1:3000"
  );
  const url = `${baseUrl}/health`;

  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    console.error(`[EmailCheck] Failed to connect: ${url}`);
    console.error(
      `[EmailCheck] ${
        error instanceof Error ? error.message : "Unknown network error"
      }`
    );
    process.exit(1);
  }

  if (!response.ok) {
    console.error(`[EmailCheck] /health returned ${response.status}`);
    process.exit(1);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    console.error("[EmailCheck] /health response is not valid JSON");
    process.exit(1);
  }

  if (!data || typeof data !== "object") {
    console.error("[EmailCheck] /health response is invalid");
    process.exit(1);
  }

  const configured =
    typeof data === "object" &&
    data !== null &&
    "emailVerificationConfigured" in data &&
    data.emailVerificationConfigured === true;
  if (!configured) {
    console.error(
      "[EmailCheck] emailVerificationConfigured=false. " +
        "Set RESEND_API_KEY and EMAIL_FROM on the backend."
    );
    process.exit(1);
  }

  console.log(`[EmailCheck] OK: emailVerificationConfigured=true (${url})`);
}

main();
