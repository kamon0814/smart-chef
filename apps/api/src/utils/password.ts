/**
 * Password Utility
 */

import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

/**
 * パスワードをハッシュ化
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * パスワードを検証
 */
export async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

/**
 * パスワード強度をチェック
 * - 最低8文字
 * - 大文字小文字を含む
 * - 数字を含む
 */
export function validatePasswordStrength(password: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push("パスワードは8文字以上である必要があります");
  }

  if (!/[a-z]/.test(password)) {
    errors.push("パスワードには小文字を含める必要があります");
  }

  if (!/[A-Z]/.test(password)) {
    errors.push("パスワードには大文字を含める必要があります");
  }

  if (!/[0-9]/.test(password)) {
    errors.push("パスワードには数字を含める必要があります");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
