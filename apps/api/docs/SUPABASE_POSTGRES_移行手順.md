# DB を Supabase Postgres に移行する手順

smart-chef-api の DB を SQLite から Supabase の PostgreSQL に移す手順です。**新規で Supabase のみ使う場合**（既存 SQLite データの移行は行わない場合）の手順です。

---

## 前提

- Supabase プロジェクトは作成済み
- 認証はすでに Supabase Auth を使用している（メール登録・ログインが Supabase で動いている）

---

## 1. Supabase の接続文字列を取得

1. Supabase ダッシュボード → **Settings** → **Database**
2. **Connection string** の **URI** を選択
3. パスワードをプレースホルダーから**実際の DB パスワード**に置き換えた文字列をコピー  
   例: `postgresql://postgres.[ref]:[YOUR-PASSWORD]@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres`

---

## 2. smart-chef-api の Prisma を Postgres 用に変更

### 2.1 schema.prisma の修正

- **prisma/schema.prisma** を開き、以下を変更する：
  - `datasource db` の `provider` を `"sqlite"` から **`"postgresql"`** に変更
  - `model User` の `id` 行を `id String @id @default(cuid())` から **`id String @id`** に変更（`@default(cuid())` を削除）

### 2.2 authService.register で id を渡す

- **src/services/authService.ts** の `register` 内で、`prisma.user.create` の `data` に **`id: randomUUID()`** を追加する（自前登録時は UUID を明示するため）。
- ファイル先頭で `import { randomUUID } from "node:crypto";` を追加し、`data` を次のようにする：

```ts
const user = await prisma.user.create({
  data: {
    id: randomUUID(),
    email: data.email,
    password: hashedPassword,
    name: data.name,
  },
});
```

---

## 3. 環境変数とマイグレーション

1. **smart-chef-api の `.env`** の `DATABASE_URL` を、手順 1 でコピーした Supabase の接続文字列に変更する
2. ターミナルで smart-chef-api に移動し、以下を実行：

```bash
cd /path/to/smart-chef-api
npx prisma generate
npx prisma db push
```

- `prisma db push` は、現在の schema を Supabase Postgres にそのまま反映します（マイグレーション履歴は残りません。履歴付きで管理したい場合は `prisma migrate dev --name init_postgres` を検討してください。既存の SQLite 用マイグレーションがある場合は、別途マイグレーション用フォルダを整理する必要がある場合があります）

---

## 4. 動作確認

1. バックエンドを再起動: `npm run dev`
2. アプリからログイン（Supabase Auth のメール/パスワード）
3. 冷蔵庫・レシピ等が問題なく表示・保存できるか確認
4. Supabase ダッシュボードの **Table Editor** で、`users` をはじめとするテーブルにデータが入っているか確認

---

## 注意

- **既存の SQLite のデータ**は、この手順では移行しません。必要なら別途データエクスポート／インポートやスクリプトで移行してください。
- 本手順は「新規に Supabase Postgres のみ使う」場合を想定しています。運用中の SQLite から移行する場合は、データ移行手順を別途検討してください。
