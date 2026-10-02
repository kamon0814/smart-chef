/** API テストの実行環境と対象ファイルを設定する。 */
import { defineConfig } from "vitest/config";

// ビルド済み dist のテストを重複実行せず、元の TypeScript だけを検証する。
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
