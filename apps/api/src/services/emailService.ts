/** メール確認リンクを Resend に送信する。HTML に埋める利用者入力はエスケープする。 */
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

interface SendVerificationEmailInput {
  to: string;
  name: string;
  verificationUrl: string;
}

export async function sendVerificationEmail(
  input: SendVerificationEmailInput
): Promise<boolean> {
  if (!env.email.resendApiKey || !env.email.from) {
    logger.warn(
      "[Email] RESEND_API_KEY or EMAIL_FROM is not configured. Verification email was not sent."
    );
    return false;
  }

  const subject = "【スマシェフ】メールアドレス確認のお願い";
  const text = `${input.name} 様\n\n以下のリンクを開いてメールアドレス確認を完了してください。\n${input.verificationUrl}\n\nこのリンクは${env.email.verificationExpiresHours}時間で無効になります。`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #111814;">
      <h2 style="margin: 0 0 12px;">スマシェフ メールアドレス確認</h2>
      <p style="margin: 0 0 12px;">${escapeHtml(input.name)} 様</p>
      <p style="margin: 0 0 16px;">以下のボタンを押してメールアドレス確認を完了してください。</p>
      <a href="${escapeAttribute(
        input.verificationUrl
      )}" style="display:inline-block;background:#2bee7c;color:#111814;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700;">メールアドレスを確認する</a>
      <p style="margin: 16px 0 0;">ボタンが開けない場合は、以下のURLをブラウザに貼り付けてください。</p>
      <p style="word-break: break-all; margin: 4px 0 0;">${escapeHtml(
        input.verificationUrl
      )}</p>
      <p style="color:#666; margin-top:16px;">このリンクは${env.email.verificationExpiresHours}時間で無効になります。</p>
    </div>
  `;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.email.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.email.from,
        to: [input.to],
        subject,
        text,
        html,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      logger.error("[Email] Failed to send verification email:", {
        status: response.status,
        body,
      });
      return false;
    }

    return true;
  } catch (error) {
    logger.error("[Email] Error while sending verification email:", error);
    return false;
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttribute(value: string): string {
  return escapeHtml(value);
}
