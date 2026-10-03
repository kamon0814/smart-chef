# セキュリティアーキテクチャ（現行）

この文書は、公開コードとローカルのマイグレーション SQL を元に保護範囲を整理します。Supabase 本番 DB の設定状態そのものを証明するものではありません。

## 信頼境界

```mermaid
flowchart LR
  App["モバイルアプリ"] -->|Bearer token| API["Express API"]
  API -->|ユーザー JWT + anon key| DataAPI["Supabase Data API"]
  DataAPI -->|RLS| DB["PostgreSQL"]
  API -->|DATABASE_URL / Prisma| DB
  API -->|サーバー秘密鍵| External["OpenAI・RevenueCat"]
```

- アプリに含める EXPO_PUBLIC_ の値は公開情報として扱います。OpenAI キー、Supabase service_role キー、DB 接続文字列は API 側だけで管理します。
- [auth.ts](../src/middleware/auth.ts) は Supabase JWT を優先して検証し、従来 JWT にも対応します。[jwt.ts](../src/utils/jwt.ts) が署名の検証を行います。
- [rateLimit.ts](../src/middleware/rateLimit.ts) は認証と AI の呼び出し回数を制限します。ゲストの識別には、Express のプロキシ設定を反映した IP を使用します。

## ユーザーデータの分離

| 経路 | アクセス制御 | 対象例 |
| --- | --- | --- |
| Supabase JWT + ユーザークライアント | JWT 付きの Data API と RLS。クエリでも userId を指定 | 買い物リスト、冷蔵庫、保存レシピの取得・保存解除 |
| Prisma + DATABASE_URL | サーバーコードが userId を条件に指定 | 保存レシピの追加、従来認証・開発用認証の対応経路、その他の DB 操作 |
| Supabase service_role | RLS を迂回できる管理権限。サーバー内の限定された処理で使用 | 一部のアカウント管理など |

RLS が有効でも、Prisma の管理用 DB 接続に自動的にユーザー単位の RLS が適用されるとは考えません。Prisma 経路では userId の指定と所有者確認が重要です。具体例は [shoppingService.ts](../src/services/shoppingService.ts) を参照してください。

[RLS マイグレーション](../prisma/migrations/)は、公開スキーマの RLS 有効化、anon / authenticated の広い権限の剥奪、必要なテーブルへの再付与、所有者ポリシーを定義します。買い物リストなどは auth.uid() とテーブルの "userId" を照合します。実際の本番 DB に適用済みかは、マイグレーション履歴と Supabase 側のポリシーを別途確認してください。

## API の防御

保存レシピの追加は、認証済み userId を使った API のトランザクションに限定します。Data API から recipes / favorite_recipes を直接追加する権限はありません。レシピの SELECT は本人の保存関係がある行だけを許可します。

Supabase 設定時の Google ログインとパスワードリセットは PKCE を使い、URL の認可コードを端末内の verifier と交換します。URL 内のアクセストークン・更新トークンと、送信先の異なるコールバックは拒否します。Apple ログインはネイティブの ID トークンを Supabase に渡します。API のブラウザ OAuth ルートは 410 を返します。Supabase 未設定時のモバイル向け ID トークン検証エンドポイントもあります。

- [server.ts](../src/server.ts) は Helmet、CORS、全体の回数制限、JSON サイズ上限を設定します。
- [validation.ts](../src/middleware/validation.ts) は Zod で入力を検証します。適用箇所は各ルートで確認できます。
- AI と管理用の外部 API 呼び出しはサーバー内で行います。端末のトークンやパスワードをログに出さないよう、[共通 API クライアント](../../mobile/services/apiClient.ts)も制限しています。

## 確認が必要な範囲

- 全 API ルートが同じ検証ミドルウェアを使うわけではありません。新しいルートの追加時は、認証・入力検証・利用回数・所有者確認を個別に確認します。
- Prisma 経路は RLS だけで保護されません。ユーザー ID を使うテストと DB 権限の確認が必要です。
- Android の平文通信許可、依存関係の残る警告、プロキシ段数の前提は配布前に確認が必要です。
