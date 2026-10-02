# Production/Staging API Setup (HTTPS)

目的: `smart-chef-api` を **HTTPS で外部公開**し、モバイルアプリの `EXPO_PUBLIC_API_URL` をローカルから切り替えられる状態にする。

前提:
- リポジトリ: `smart-chef`（API のディレクトリ: `apps/api`）
- DB: PostgreSQL（Supabase 推奨）
  - 本番で「メール確認（verification）」を使う場合は Resend が必要

---

## 1. 公開URLを決める

- Staging（推奨）: 例 `https://api-stg.example.com`
- Production: 例 `https://api.example.com`

以降、この URL を `<API_BASE_URL>` として使う。

---

## 2. PostgreSQL を用意して `DATABASE_URL` を作る

最短は Supabase:
- Supabase → Settings → Database → Connection string → URI を取得
- 例（Transaction pooler）:
  - `postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres`

---

## 3. サーバーの環境変数を用意する

`apps/api/src/config/env.ts` のバリデーションに合わせて設定する。

必須:
- `DATABASE_URL`
- `JWT_SECRET`（32文字以上）
- `OPENAI_API_KEY`（`sk-` で始まる）
- `NODE_ENV=production`

メール確認を使う場合（`EMAIL_VERIFICATION_ENABLED=true` の場合）:
- `EMAIL_VERIFICATION_ENABLED=true`
- `RESEND_API_KEY`
- `EMAIL_FROM`
- `EMAIL_VERIFY_BASE_URL=<API_BASE_URL>/api/auth/verify-email`
- `APP_LOGIN_DEEP_LINK=smartchefai://login`（通常はこのまま）
- `EMAIL_VERIFICATION_EXPIRES_HOURS=24`（任意）

メール確認を使わない場合（推奨: Supabase Auth を利用）:
- `EMAIL_VERIFICATION_ENABLED=false`（未設定でもデフォルト false）

Google / Apple ログイン（モバイル）を使う場合（未設定だと `/api/auth/*/verify` が 503 になる）:
- `GOOGLE_CLIENT_ID`
- `APPLE_CLIENT_ID`（空は不可。サービスIDでもBundle IDでも可）

課金（RevenueCat サーバー検証）を本番で動かす場合:
- `REVENUECAT_API_KEY`（RevenueCat の **Secret API key**）
- `REVENUECAT_WEBHOOK_SECRET`（Webhook の Authorization: `Bearer <secret>` と一致させる）

任意:
- `PORT`（未指定なら 3000。多くのPaaSは自動で `PORT` を渡す）
- `CORS_ORIGIN`（Web を使う場合に追加。モバイルのみなら通常問題になりにくい）

---

## 4. デプロイ（PaaS想定）

どのPaaSでも概ね同じです（HTTPS終端はPaaSに任せる）。

- ソース: `https://github.com/kamon0814/smart-chef`（新しい公開リポジトリを作成した後）
- Root Directory: `apps/api`（既存の Render サービスで設定）
- Build: `npm ci --include=dev && npm run build`（`NODE_ENV=production` が設定されていても、TypeScript・型定義などのビルド用依存関係をインストールする）
- 起動: `npm start`（= `node dist/server.js`）
- DB反映（初回 & マイグレーション追加時）:
  - `npx prisma migrate deploy`
  - 実行タイミングは「デプロイ後に手動」または「起動前Hook/Startコマンドに連結（例: migrate deploy && start）」のどちらでも可

---

## 5. 起動確認（必須）

1. `GET <API_BASE_URL>/health`
2. 期待値:
   - `success: true`
   - `environment: "production"`
   - `emailVerificationEnabled: true/false`
   - `emailVerificationConfigured: true`（`emailVerificationEnabled: true` の場合のみ）

---

## 6. スモークテスト（推奨）

メール/パスワードを使う場合:
- `POST <API_BASE_URL>/api/auth/register` を実行し、確認メールが届くこと

Google/Appleを使う場合:
- アプリからログインを実行し、`/api/auth/google/verify` または `/api/auth/apple/verify` が 503 にならないこと

---

## よくある詰まりポイント

- ビルド中に `@types/express` や `vitest` が見つからない: 開発用依存関係が省かれている。Build Command を上記の `npm ci --include=dev && npm run build` にする

- `NODE_ENV=production` で起動できない（メール確認を有効にしている）: `RESEND_API_KEY` / `EMAIL_FROM` / `EMAIL_VERIFY_BASE_URL` が未設定
- DB接続できない: `DATABASE_URL` が誤り、または接続元（PaaS）から DB が到達できていない
- Google/Appleログインが 503: `GOOGLE_CLIENT_ID` / `APPLE_CLIENT_ID` 未設定
