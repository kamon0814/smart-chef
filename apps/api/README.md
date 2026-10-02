# Smart Chef API

[スマシェフ](../../README.md)の Express / TypeScript API です。画像からの食材認識、レシピ生成、在庫・買い物リストの保存、認証、利用回数、購読状態を扱います。

## API の役割

| 経路 | 主な処理 |
| --- | --- |
| /api/auth | メール認証、Google / Apple のトークン検証、アカウント管理 |
| /api/scan | 食材画像の認識 |
| /api/recipes | レシピ生成・提案・保存 |
| /api/fridge、/api/shopping | ユーザーごとの在庫・買い物リスト |
| /api/usage、/api/subscription | 利用回数と購読状態 |
| /api/webhooks | RevenueCat からの通知 |
| /health | サーバーの稼働確認 |

[ルート定義](src/routes/) → [認証・入力検証](src/middleware/) → [コントローラー](src/controllers/) → [サービス](src/services/) の順で処理します。DB の構造は [Prisma スキーマ](prisma/schema.prisma)にあります。

## 認証とデータアクセス

Supabase JWT を検証したリクエストでは、買い物リストなど一部のサービスがユーザートークン付きの Supabase クライアントを使います。この経路では RLS が適用されます。従来 JWT / 開発用認証の経路は Prisma を使い、クエリを userId で絞ります。両経路がある理由と境界は[買い物リストサービス](src/services/shoppingService.ts)にコメントしています。

AI 用の OpenAI キーと Supabase の service_role キーはサーバー環境変数で管理します。認証、回数制限、入力検証は [middleware](src/middleware/) で行います。

## ローカル起動

Node.js 20、npm、PostgreSQL が必要です。AI を実際に呼ぶには OpenAI API キーも必要です。統合リポジトリのルートから実行します。

~~~bash
cd apps/api
npm ci
cp .env.example .env
~~~

.env に DATABASE_URL、32文字以上の JWT_SECRET、OPENAI_API_KEY を設定します。Supabase Auth を使う場合は SUPABASE_URL と認証用の設定も加えます。環境変数は [env.ts](src/config/env.ts) で検証されます。

~~~bash
npm run prisma:generate
npm run dev
~~~

空の開発用 DB にスキーマを適用する場合は、[マイグレーション](prisma/migrations/)の内容を確認してから `npx prisma migrate deploy` を実行します。RLS ポリシーも SQL に含まれます。既存の本番 DB への適用状態は別途確認が必要です。稼働確認は http://localhost:3000/health です。

## 品質確認

~~~bash
npm run lint
npm run build
npm test -- --run
~~~

[API CI](../../.github/workflows/api-ci.yml) でも依存インストール、Lint、ビルド、テストを実行します。Render の Root Directory は apps/api です。ビルド・起動設定は[運用資料](../../docs/PRODUCTION_API_SETUP.md)を参照してください。

## 関連資料

- [認証・RLS の説明](docs/SECURITY_ARCHITECTURE.md)
- [DB 移行の経緯](docs/SUPABASE_POSTGRES_移行手順.md)
