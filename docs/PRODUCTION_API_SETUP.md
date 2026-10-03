# API の本番デプロイ設定

この手順は [API の実装](../apps/api/src/server.ts)、[環境変数の検証](../apps/api/src/config/env.ts)、[Prisma スキーマ](../apps/api/prisma/schema.prisma)に対応しています。API のホスティングは Render、認証と DB は Supabase を前提にしています。

## 1. 公開 URL を決める

API の HTTPS URL を用意します。以下では `<API_BASE_URL>` と表記します。モバイルの preview / production の接続先は [eas.json](../apps/mobile/eas.json) で設定します。ステージングに接続する場合も、その環境用の HTTPS URL を指定します。

## 2. DB 接続を設定する

Supabase プロジェクトの **Connect** 画面で接続文字列を取得します。ホストとユーザー名は表示された値を使い、DB パスワードを設定してください。[Supabase の接続方法](https://supabase.com/docs/guides/database/connecting-to-postgres)を参照してください。

常駐 API とマイグレーションには **Session pooler**、または実行環境から到達可能な **Direct connection** を使います。Session pooler の例は次のとおりです。実際の接続文字列は Git に登録せず、サーバーの環境変数で管理します。

~~~text
postgresql://postgres.<project-ref>:<password>@<pooler-host>:5432/postgres?sslmode=require
~~~

API が Transaction pooler を使う場合、リポジトリで使用している Prisma 5 では接続文字列に `pgbouncer=true` を追加します。マイグレーション実行時の `DATABASE_URL` は、同じ DB の Session pooler または Direct connection に切り替えます。現行スキーマは `DATABASE_URL` のみを読み、`DIRECT_URL` への自動切り替えは行いません。

DB の SQL は Supabase の `anon` / `authenticated` ロールと `auth.uid()` を使用します。API の Prisma 接続には、サーバー処理に必要な DB 権限が必要です。モバイル利用者の RLS は Data API 経路で適用します。

## 3. サーバーの環境変数を設定する

設定項目の一次情報は [env.ts](../apps/api/src/config/env.ts)と [.env.example](../apps/api/.env.example)です。

### 起動に必要な設定

| 変数 | 内容 |
| --- | --- |
| DATABASE_URL | 対象 Supabase プロジェクトの PostgreSQL 接続文字列 |
| JWT_SECRET | API 独自の JWT 用の秘密値。32文字以上 |
| OPENAI_API_KEY | サーバー用 API キー。`sk-` で始まる値 |
| NODE_ENV | 本番では `production` |

`PORT` はホスティング環境の値を使います。未指定時は 3000 です。`CORS_ORIGIN` は許可する Web の Origin をカンマ区切りで設定します。

### Supabase Auth を使うモバイル向けの設定

| 変数 | 内容 |
| --- | --- |
| SUPABASE_URL | モバイルと同じ Supabase プロジェクトの URL。非対称署名 JWT の JWKS 取得にも使用 |
| SUPABASE_ANON_KEY | ユーザー JWT を付けた Data API / RLS アクセス用 |
| SUPABASE_SERVICE_KEY | アカウント削除などの管理処理用 service_role キー。サーバーだけに設定 |
| EMAIL_VERIFICATION_ENABLED | API 独自のメール確認設定。Supabase Auth を使う構成では `false` |

モバイルのメール登録・確認メール・パスワードリセットは Supabase Auth を呼びます。メール確認の有効化やメール送信設定は Supabase 側で管理します。API の `EMAIL_VERIFICATION_ENABLED` は Supabase の Confirm email 設定を変更しません。

API は ES256 / RS256 の Supabase JWT を JWKS で検証します。HS256 の検証経路は `SUPABASE_JWT_SECRET` を使います。署名方式と設定の対応は [jwt.ts](../apps/api/src/utils/jwt.ts)を確認してください。

### API 独自の認証を使う場合

Supabase を設定しないモバイルは API 独自の認証経路を使います。Google / Apple の ID トークン検証には、それぞれ `GOOGLE_CLIENT_ID` / `APPLE_CLIENT_ID` が必要です。これらが未設定の検証エンドポイントは 503 を返します。Supabase Auth 経由の Google / Apple ログインは Supabase の Providers 側で設定します。

API のメール登録は [authService.ts](../apps/api/src/services/authService.ts)でユーザーを作成し、Resend に確認メールを依頼します。メール送信には `RESEND_API_KEY` と `EMAIL_FROM` が必要です。ログイン時に API のメール確認を必須にする場合は、次も設定します。

- `EMAIL_VERIFICATION_ENABLED=true`
- `EMAIL_VERIFY_BASE_URL=<API_BASE_URL>/api/auth/verify-email`
- `APP_LOGIN_DEEP_LINK=smartchefai://login`
- `EMAIL_VERIFICATION_EXPIRES_HOURS` は必要に応じて指定します。

本番で API のメール確認を有効にした場合、`RESEND_API_KEY` / `EMAIL_FROM` / `EMAIL_VERIFY_BASE_URL` が不足すると起動できません。

### 課金と Webhook

- `REVENUECAT_API_KEY`：RevenueCat の Secret API key。サーバーからの購読確認に使用します。
- `REVENUECAT_WEBHOOK_SECRET`：Webhook の Authorization ヘッダーに設定する `Bearer <secret>` と一致させます。
- `REVENUECAT_API_TIMEOUT_MS`：必要に応じて指定します。既定値は env.ts を参照してください。

## 4. デプロイと DB 反映

Render の設定は次のとおりです。

| 項目 | 設定 |
| --- | --- |
| ソース | このリポジトリのデプロイ対象ブランチ |
| Root Directory | `apps/api` |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |

ビルドは Prisma Client の生成と TypeScript のコンパイルを行います。起動時のコマンドは `node dist/server.js` です。

DB の反映は apps/api から行います。実行前に対象 DB とマイグレーション履歴を確認します。

~~~bash
npx prisma migrate status
npx prisma migrate deploy
~~~

新規環境は全マイグレーションを適用してからサービスを利用します。既存環境の保存レシピ権限を更新する場合は、**現在の API をデプロイ → DB マイグレーションを適用 → 更新したモバイルを配布**の順で反映します。`20261003010000_restrict_saved_recipe_access` は保存レシピの読み取りを本人に限定し、Data API からの直接追加を禁止します。

Session pooler / Direct connection を `DATABASE_URL` に使う環境では、`npm run start:migrate` でマイグレーション後に API を起動することもできます。既存 API と DB の権限を切り替える際は、上記の反映順を守ってください。

## 5. 起動確認（必須）

`GET <API_BASE_URL>/health` が以下を返すことを確認します。

- `success: true`
- `environment: "production"`
- `emailVerificationEnabled` が API 独自のメール確認設定と一致すること
- API のメール確認が有効な場合は `emailVerificationConfigured: true`

このレスポンスは Supabase のメール送信・OAuth 設定や DB の RLS 適用を検証するものではありません。

## 6. モバイルとデータアクセスの確認

Supabase の Redirect URLs に次を登録します。モバイルの公開環境変数で上書きする場合は、その URL を登録します。

- `smartchefai://auth/callback`
- `smartchefai://reset-password`

Google ログインとパスワードリセットは PKCE の認可コードを交換します。リセットは依頼した端末の同じアプリでリンクを開きます。アクセストークン・更新トークン入りのリンクは拒否するため、現在のアプリからリセットメールを送信してください。[Supabase の PKCE の制約](https://supabase.com/docs/guides/auth/sessions/pkce-flow#limitations)も参照してください。

API の `/api/auth/google` / `/api/auth/apple` と各 callback / error ルートは 410 を返します。`POST /api/auth/google/verify` と `POST /api/auth/apple/verify` は ID トークン検証用です。

実機でメール登録・ログイン、Google / Apple ログイン、同じ端末でのパスワードリセットを確認します。Supabase のメール確認を有効にする場合は、確認メールと確認後のログインも確認します。

異なる二つのアカウントで保存・一覧・保存解除を実行し、本人のレシピだけを取得できることを確認します。[RLS の説明](../apps/api/docs/RLS_EXPLANATION.md#本番-db-での確認)にポリシー確認と隔離 DB での権限テストを記載しています。

## 確認できている範囲

文書はリポジトリの現行コード・設定と照合しています。本番 DB のマイグレーション適用、Render の稼働コード、Supabase の Providers / Redirect URLs、実機の認証動作は、この文書の更新では確認・変更していません。

## 設定の確認箇所

| 症状 | 確認する内容 |
| --- | --- |
| ビルドで型定義や vitest が見つからない | Build Command が開発用依存関係を含むか |
| 本番で API のメール確認を有効にすると起動しない | Resend と確認 URL の必須設定 |
| DB に接続できない | 接続文字列、ネットワーク、接続方式 |
| Data API 経路でデータ操作できない | SUPABASE_ANON_KEY、JWT、DB の権限と RLS |
| API の Google / Apple 検証が 503 | 対応する CLIENT_ID |
| PKCE コード交換が失敗する | Redirect URLs、依頼した端末・アプリで開いているか、新しい認証操作で verifier が置き換わっていないか |
