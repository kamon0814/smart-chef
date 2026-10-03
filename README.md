# スマシェフ / Smart Chef

冷蔵庫の食材を写真から確認・登録し、在庫に合わせたレシピを提案するモバイルアプリです。買い物リストや賞味期限の管理にも対応しています。Expo アプリと Express API をこのリポジトリで管理しています。

## できること

1. カメラ画像から食材候補を認識し、確認して冷蔵庫に登録する。
2. 在庫の食材を使ったレシピを生成・保存する。
3. 買い物リストを管理する。ゲスト時は端末内、ログイン時は API を使う。
4. メール、Google、Apple でログインする。AI 利用回数と有料プランの状態を管理する。

AI の応答には誤りがあり得るため、食材やレシピの内容は利用者が確認する設計です。

## 構成とデータの流れ

```mermaid
flowchart LR
  Mobile["Expo / React Native<br/>apps/mobile"] -->|認証| Auth["Supabase Auth"]
  Mobile -->|HTTPS / Bearer token| API["Express API<br/>apps/api"]
  API -->|Prisma または RLS 適用クライアント| DB["Supabase PostgreSQL"]
  API -->|画像認識・レシピ生成| OpenAI["OpenAI API"]
  API -->|購読状態の確認| RevenueCat["RevenueCat"]
```

| 領域 | 主な技術 | この構成にした理由 |
| --- | --- | --- |
| モバイル | Expo、React Native、TypeScript | iOS / Android を一つのコードベースで開発するため |
| API | Node.js、Express、Zod | AI キーを端末に置かず、入力検証と利用回数管理をサーバーで行うため |
| 認証・DB | Supabase Auth、PostgreSQL、Prisma | 認証と永続化をまとめ、既存の API 経路も段階的に移行するため |
| 配信・検証 | Render、EAS Build、GitHub Actions | API とアプリを別々にビルドし、変更ごとに自動検証するため |

Supabase JWT で認証した買い物・冷蔵庫の操作と保存レシピの取得・保存解除は、API がユーザートークンを使って RLS を適用します。保存レシピの追加は認証済み API の Prisma トランザクションで行います。API 独自の JWT と開発用認証の経路では、Prisma のクエリをユーザー ID で絞ります。[保存レシピのサービス](apps/api/src/services/savedRecipeService.ts)と[買い物リストのサービス](apps/api/src/services/shoppingService.ts)で確認できます。

## コードを読む順番

- [モバイルの認証状態](apps/mobile/contexts/AuthContext.tsx) → [共通 API クライアント](apps/mobile/services/apiClient.ts)
- [API のルート](apps/api/src/routes/scanRoutes.ts) → [認証・利用者識別](apps/api/src/middleware/auth.ts) → [AI 処理](apps/api/src/services/openaiService.ts)
- [買い物リストのサービス](apps/api/src/services/shoppingService.ts) → [Prisma スキーマ](apps/api/prisma/schema.prisma)

## ローカルで動かす

Node.js、npm、Supabase プロジェクト、OpenAI API キーが必要です。CI の Node.js バージョンは [API CI](.github/workflows/api-ci.yml) と [モバイル CI](.github/workflows/ci.yml)で確認できます。Google / Apple ログイン、広告、課金には各サービスの設定も必要です。実際のキーは Git に登録しません。

リポジトリのルートで実行します。

~~~bash
npm ci --prefix apps/api
npm ci --prefix apps/mobile
cp apps/api/.env.example apps/api/.env
cp apps/mobile/.env.development.example apps/mobile/.env
~~~

二つの環境ファイルに接続先と必要なキーを設定します。[API のセットアップ](apps/api/README.md#ローカル起動)に従って DB のマイグレーションと Prisma Client の生成を済ませてから、ターミナルを分けて起動します。

~~~bash
npm --prefix apps/api run dev
~~~

~~~bash
npm --prefix apps/mobile start
~~~

開発用のモバイル環境ファイルは API を localhost:3000 としているため、実機では端末から届く PC のアドレスに変更します。[モバイルのセットアップ](apps/mobile/README.md)も参照してください。

## 品質確認

~~~bash
npm --prefix apps/api run lint
npm --prefix apps/api run build
npm --prefix apps/api test -- --run
npm --prefix apps/mobile run lint
(cd apps/mobile && npx tsc --noEmit)
npm --prefix apps/mobile test -- --runInBand
~~~

同じ確認は [API CI](.github/workflows/api-ci.yml) と [モバイル CI](.github/workflows/ci.yml) でも実行します。実機動作は EAS の preview ビルドで確認します。

## 運用と現在の制約

- API のデプロイ設定は Render を前提とし、Root Directory は apps/api。EAS コマンドは apps/mobile から実行します。稼働環境への反映状況は[デプロイ手順](docs/PRODUCTION_API_SETUP.md)に沿って確認します。
- 公開用の画面キャプチャと操作動画はまだリポジトリにありません。stitch 配下の画像はデザイン資料であり、実機の画面ではありません。
- 依存パッケージの残る警告、Expo の互換性、Android の平文通信設定は公開前の確認事項です。
- ログイン中に通信障害が起きた際の買い物リストの端末保存は、自動同期されません。
- API 独自の JWT と Supabase JWT の両方に対応しています。DB の接続経路と保護範囲は[認証・DBの設計資料](apps/api/docs/SECURITY_ARCHITECTURE.md)を参照してください。

[モバイルの詳細](apps/mobile/README.md) · [API の詳細](apps/api/README.md) · [公開ドキュメント](docs/README.md)
