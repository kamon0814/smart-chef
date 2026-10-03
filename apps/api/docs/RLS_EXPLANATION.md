# RLS（Row Level Security）の適用範囲

RLS は PostgreSQL が行単位でアクセスを判断する仕組みです。スマシェフでは Supabase Data API にユーザー JWT を付けてアクセスする経路で使います。以下は[マイグレーション SQL](../prisma/migrations/)と API 実装から整理した内容です。公開コードだけで本番 DB への適用状態は確認できません。

## 現在のポリシー

マイグレーションは公開スキーマのアプリ用テーブルで RLS を有効にし、anon と authenticated の広い権限を剥奪します。その後、必要なテーブルに操作権限とポリシーを付けます。

| テーブル | authenticated に許す操作 | 主な条件 |
| --- | --- | --- |
| fridge_items、shopping_items | 読み取り・作成・更新・削除 | 行の "userId" が auth.uid() と一致 |
| favorite_recipes | 読み取り・削除 | 行の "userId" が auth.uid() と一致。追加は API 経由のみ |
| recipes | 読み取り | 本人の favorite_recipes に紐づく行のみ。追加は API 経由のみ |
| users、refresh_tokens、daily_usages など | Data API の一般ユーザーには付与しない | API 側の限定された処理で扱う |

例えば買い物リストの SELECT ポリシーは次の条件です。

~~~sql
USING ("userId" = auth.uid()::text)
~~~

列名は user_id ではなく "userId" です。コードでは[ユーザー JWT 付きクライアント](../src/config/supabase.ts)を作り、[shoppingService.ts](../src/services/shoppingService.ts)から呼び出します。コード側でも userId を条件に加えています。

## 保存レシピの追加と取得

保存レシピは `recipes_select_saved_own` により、本人の `favorite_recipes` に紐づく行だけを取得できます。`recipes` と `favorite_recipes` の INSERT 権限は anon / authenticated に付与しません。追加は認証済み API が Prisma のトランザクションで行い、ユーザー行のロック、保存件数の判定、レシピと保存関係の作成をまとめて実行します。保存解除は本人の favorite 行だけを削除できます。

## RLS が保護しない経路

[Prisma クライアント](../src/config/database.ts)は DATABASE_URL で PostgreSQL に接続します。この接続にはモバイル利用者の JWT が付かないため、Supabase Data API のユーザー別 RLS に依存できません。API 独自の JWT / 開発用認証の処理では API コードが userId を絞ります。service_role キーを使う管理クライアントも RLS を迂回できるため、端末に配布しません。

つまり「RLS を有効にしたので API のすべての DB 操作が自動的にユーザー単位で保護される」という説明は正しくありません。新しいテーブルや API を加える際は、どの接続経路を通るかを先に確認します。

## 本番 DB での確認

ローカルにマイグレーションファイルがあることと、本番 DB に適用済みであることは別です。Supabase の SQL Editor または読み取り専用の DB 接続で、対象テーブルとポリシーを確認できます。

~~~sql
SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
~~~

加えて、二つの実ユーザーで自分の行だけを取得・変更できることと、他人の ID を指定した操作が拒否されることを検証します。Prisma 経路のユーザー分離も別にテストします。[セキュリティアーキテクチャ](SECURITY_ARCHITECTURE.md)に全体の境界をまとめています。

保存レシピの権限は、全マイグレーションを適用した隔離されたテスト DB で次の SQL を実行して検証できます。apps/api から実行し、DATABASE_URL はテスト DB の Session pooler / Direct connection を指定します。テスト用データと保存解除は最後にロールバックします。

~~~bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f prisma/tests/saved_recipe_permissions.sql
~~~
