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

Supabase JWT を検証したリクエストでは、買い物リスト・冷蔵庫の操作と保存レシピの取得・保存解除にユーザートークン付きの Supabase クライアントを使い、RLS を適用します。保存レシピの追加は Prisma のトランザクションで行います。API 独自の JWT / 開発用認証の経路も Prisma を使い、クエリを userId で絞ります。接続経路は[保存レシピサービス](src/services/savedRecipeService.ts)と[買い物リストサービス](src/services/shoppingService.ts)で確認できます。

AI 用の OpenAI キーと Supabase の service_role キーはサーバー環境変数で管理します。認証、回数制限、入力検証は [middleware](src/middleware/) で行います。

## ローカル起動

Node.js、npm、Supabase プロジェクトが必要です。CI の Node.js バージョンは [API CI](../../.github/workflows/api-ci.yml)を参照してください。AI を実際に呼ぶには OpenAI API キーも必要です。統合リポジトリのルートから実行します。

~~~bash
cd apps/api
npm ci
cp .env.example .env
~~~

.env に DATABASE_URL、32文字以上の JWT_SECRET、OPENAI_API_KEY を設定します。モバイルから Supabase Auth を使う場合は、API に SUPABASE_URL、SUPABASE_ANON_KEY、アカウント削除用の SUPABASE_SERVICE_KEY も設定します。非対称署名の JWT は SUPABASE_URL から取得する JWKS で検証します。設定項目は [env.ts](src/config/env.ts)と[デプロイ手順](../../docs/PRODUCTION_API_SETUP.md#3-サーバーの環境変数を設定する)にまとめています。

DATABASE_URL は Supabase の Connect 画面で取得します。常駐 API とマイグレーションには Session pooler または到達可能な Direct connection を使用します。リポジトリの SQL は Supabase の anon / authenticated ロールと auth.uid() を使うため、それらがない通常の PostgreSQL にそのまま適用する手順には対応していません。[Supabase の接続方法](https://supabase.com/docs/guides/database/connecting-to-postgres)も参照してください。

空の開発用 DB では、以下でテーブルと RLS ポリシーを適用してから起動します。

~~~bash
npm run prisma:generate
npx prisma migrate deploy
npm run dev
~~~

スキーマと RLS の定義は[マイグレーション](prisma/migrations/)で管理します。既存 DB は `npx prisma migrate status` で履歴を確認し、本番への適用は[デプロイ手順](../../docs/PRODUCTION_API_SETUP.md#4-デプロイと-db-反映)に従います。稼働確認は http://localhost:3000/health です。

## 品質確認

~~~bash
npm run lint
npm run build
npm test -- --run
~~~

[API CI](../../.github/workflows/api-ci.yml) でも依存インストール、Lint、ビルド、テストを実行します。Render の Root Directory は apps/api です。ビルド・起動設定は[運用資料](../../docs/PRODUCTION_API_SETUP.md)を参照してください。

## 関連資料

- [認証・RLS の説明](docs/SECURITY_ARCHITECTURE.md)
- [RLS の適用範囲と権限検証](docs/RLS_EXPLANATION.md)
- [API のデプロイ設定](../../docs/PRODUCTION_API_SETUP.md)
