# モバイルアプリ

スマシェフの Expo / React Native アプリです。全体像と API との関係は[リポジトリの README](../../README.md)を参照してください。

## 主な画面と機能

| 画面 | 実装 |
| --- | --- |
| ホーム | カメラで食材を撮影し、AI の認識候補を確認して在庫に追加 |
| 冷蔵庫 | 食材の登録・編集、賞味期限の確認 |
| レシピ | 在庫からの AI 提案、詳細表示、保存 |
| 買い物 | 追加・編集・購入済みチェック。ゲストは端末保存、ログイン時は API |
| 設定 | アカウント、言語、通知、購読状態 |

AI 処理は[スキャン用サービス](services/scanService.ts)と[レシピ用サービス](services/recipeService.ts)から API に依頼します。端末に OpenAI の秘密鍵は置きません。

## データと認証

- [AuthContext](contexts/AuthContext.tsx) がログイン状態を管理し、[authService](services/authService.ts) が Supabase Auth のセッションを扱います。既存 API 認証との互換経路も残っています。
- [apiClient](services/apiClient.ts) がアクセストークン、タイムアウト、エラー処理を共通化します。
- [ShoppingContext](contexts/ShoppingContext.tsx) はログイン中に API を使い、ゲスト時は端末内の保存領域を使います。通信障害時は端末の保存データを表示できますが、完全なオフライン同期ではありません。
- 画面は app/、共有 UI は components/、状態管理は contexts/、外部との通信は services/ に置いています。

Supabase 設定時の Google ログインはブラウザで [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) を使用し、URL の認可コードを端末内の verifier と交換します。Apple ログインは iOS のネイティブ認証から得た ID トークンを Supabase に渡します。Supabase 未設定時の Google / Apple ログインは API の ID トークン検証エンドポイントを使います。

Supabase の Redirect URLs に `smartchefai://auth/callback` と `smartchefai://reset-password` を登録してください。公開環境変数で上書きする場合は、その URL を登録します。パスワードリセットは依頼した端末の同じアプリでリンクを開く必要があります。コールバックは期待する送信先と認可コードを検証し、アクセストークン・更新トークン入りの URL は拒否します。リセットリンクは現在のアプリから送信してください。

## ローカル起動

Node.js と npm が必要です。CI の Node.js バージョンは[モバイル CI](../../.github/workflows/ci.yml)を参照してください。リポジトリのルートから移動します。

~~~bash
cd apps/mobile
npm ci
cp .env.development.example .env
npm start
~~~

.env に API URL と Supabase の公開用設定などを指定します。開発テンプレートの API URL は localhost:3000 です。実機からローカル API に接続する場合は、同じネットワーク上で到達できる PC のアドレスに変更してください。

EXPO_PUBLIC_ で始まる値はアプリに組み込まれます。Supabase の service_role キーや OpenAI キーなどの秘密情報は設定しないでください。サーバー側の設定は [API README](../api/README.md)を参照してください。

## テストとビルド

~~~bash
npm run lint
npx tsc --noEmit
npm test -- --runInBand
~~~

テスト対象と実行方法は[テストガイド](__tests__/README.md)にまとめています。

EAS ビルドは apps/mobile から実行します。

~~~bash
npx eas-cli build --platform ios --profile preview
~~~

preview / production の API URL と開発フラグは [eas.json](eas.json) に定義されています。ネイティブ依存を変更した場合は、実機に入れた新しいビルドで確認してください。

## 関連資料

- [モバイル CI](../../.github/workflows/ci.yml)
- [EAS プロファイル](../../docs/EAS_BUILD_PROFILES.md)
