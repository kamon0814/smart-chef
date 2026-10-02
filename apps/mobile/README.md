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

AI 処理は[スキャン用サービス](services/scanService.ts)と[レシピ用サービス](services/recipeService.ts)から API に依頼します。端末に OpenAI の秘密鍵は置きません。過去の資料にある「モック API のみ」「レシートスキャン」は現行の機能説明ではありません。

## データと認証

- [AuthContext](contexts/AuthContext.tsx) がログイン状態を管理し、[authService](services/authService.ts) が Supabase Auth のセッションを扱います。既存 API 認証との互換経路も残っています。
- [apiClient](services/apiClient.ts) がアクセストークン、タイムアウト、エラー処理を共通化します。
- [ShoppingContext](contexts/ShoppingContext.tsx) はログイン中に API を使い、ゲスト時は端末内の保存領域を使います。通信障害時は端末の保存データを表示できますが、完全なオフライン同期ではありません。
- 画面は app/、共有 UI は components/、状態管理は contexts/、外部との通信は services/ に置いています。

## ローカル起動

Node.js 20 と npm が必要です。リポジトリのルートから移動します。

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

EAS ビルドは apps/mobile から実行します。

~~~bash
npx eas-cli build --platform ios --profile preview
~~~

preview / production の API URL と開発フラグは [eas.json](eas.json) に定義されています。ネイティブ依存を変更した場合は、実機に入れた新しいビルドで確認してください。

## 関連資料

- [モバイル CI](../../.github/workflows/ci.yml)
- [EAS プロファイル](../../docs/EAS_BUILD_PROFILES.md)
