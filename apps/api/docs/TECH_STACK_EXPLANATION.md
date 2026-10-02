# スマシェフの技術構成

この文書は現在の統合リポジトリに対応しています。旧 SQLite / Vercel 構成の説明は現行の動作を表しません。

## 全体像

```mermaid
flowchart LR
  App["Expo / React Native"] -->|ログイン| Auth["Supabase Auth"]
  App -->|HTTPS| API["Express API / Render"]
  API -->|DB 接続| Postgres["Supabase PostgreSQL"]
  API -->|ユーザー JWT + anon key| RLS["Supabase Data API / RLS"]
  API -->|画像・文章| AI["OpenAI"]
```

| 技術 | 役割 | 主なコード |
| --- | --- | --- |
| Expo / React Native | iOS・Android の画面と端末機能 | [apps/mobile/app](../../mobile/app/) |
| Supabase Auth | メール、Google、Apple の認証とセッション | [authService.ts](../../mobile/services/authService.ts) |
| Express / TypeScript | 認証確認、AI 呼び出し、利用回数、データ操作 | [server.ts](../src/server.ts) |
| PostgreSQL | ユーザー、在庫、買い物リストなどの永続化 | [schema.prisma](../prisma/schema.prisma) |
| Prisma | スキーマ、マイグレーション、サーバー側の DB アクセス | [database.ts](../src/config/database.ts) |
| Supabase JS | ユーザー JWT 付きの RLS 経路、一部の管理操作 | [supabase.ts](../src/config/supabase.ts) |
| Render | API プロセスのホスティング | [運用設定](../../../docs/PRODUCTION_API_SETUP.md) |
| EAS Build | モバイルアプリのビルドと配布 | [eas.json](../../mobile/eas.json) |

## Prisma と Supabase を両方使う理由

Prisma と Supabase は別々の DB ではありません。どちらも同じ PostgreSQL に接続します。Prisma はスキーマ管理と既存 API の DB 操作に使います。買い物リスト・冷蔵庫・保存レシピの Supabase 認証経路では、ユーザー JWT を付けた Supabase クライアントを使い、RLS を適用します。

従来 JWT と開発用認証の経路は Prisma に残っています。Prisma の DB 接続にはユーザー JWT が付かないため、この経路のユーザー分離は各クエリの userId 条件で行います。[shoppingService.ts](../src/services/shoppingService.ts)に二経路の実例があります。この併存は移行コストを抑える一方、両経路のテストと権限確認が必要です。

## 1 リクエストの例：買い物リスト取得

1. アプリの [shoppingApi.ts](../../mobile/services/shoppingApi.ts) が API を呼ぶ。
2. [apiClient.ts](../../mobile/services/apiClient.ts) がアクセストークンを付ける。
3. API の [認証ミドルウェア](../src/middleware/auth.ts) がトークンを検証し、userId を決める。
4. [shoppingService.ts](../src/services/shoppingService.ts) が認証方式に応じて Supabase の RLS 経路か Prisma 経路を選ぶ。
5. 必要な項目だけをレスポンスへ変換してアプリに返す。

食材の写真は [scanService.ts](../../mobile/services/scanService.ts) から API に送ります。OpenAI キーは API 側の環境変数に置き、モバイルアプリに含めません。

## 設定と検証

- API の接続先・秘密鍵：[env.ts](../src/config/env.ts) と [.env.example](../.env.example)
- アプリの公開用設定：[.env.development.example](../../mobile/.env.development.example) と [eas.json](../../mobile/eas.json)
- アクセス制御の実際の範囲：[セキュリティアーキテクチャ](SECURITY_ARCHITECTURE.md) と [RLS の説明](RLS_EXPLANATION.md)
- ビルドとテスト：[ルート README](../../../README.md#品質確認)
