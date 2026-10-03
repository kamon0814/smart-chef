# モバイルのテストガイド

テストは [package.json](../package.json) の scripts と [jest.config.js](../jest.config.js)で設定済みです。apps/mobile から実行します。

## セットアップと実行

~~~bash
npm ci

# 全テストを一度実行
npm test -- --runInBand

# watch モード
npm run test:watch

# カバレッジ
npm run test:coverage

# 特定のファイル
npm test -- --runInBand expiryHelpers.test.ts

# Jest が検出するテスト一覧
npm test -- --listTests --runInBand
~~~

Jest の preset は jest-expo、watchman は無効です。`@/` は apps/mobile を指します。`__tests__/**/*.test.ts?(x)` が検出対象です。カバレッジの対象は utils / services / hooks / contexts で、達成率のしきい値は設定していません。

## 現在のテスト対象

| 領域 | ファイル | 主な検証内容 |
| --- | --- | --- |
| 認証 | [authService.test.ts](services/authService.test.ts) | メール・Google・Apple 認証、トークン管理、PKCE コード交換、不正なコールバックとリセットリンクの拒否 |
| Supabase 設定 | [supabase.test.ts](services/supabase.test.ts) | PKCE と URL からの自動セッション取り込み無効化 |
| PKCE の暗号処理 | [pkceCrypto.test.ts](services/pkceCrypto.test.ts) | ネイティブ乱数、SHA-256、実際の Supabase SDK による S256 challenge と verifier の保存 |
| 認証情報の保存 | [secureStorage.test.ts](services/secureStorage.test.ts) | SecureStore、Web と利用不可時の AsyncStorage 経路 |
| API クライアント | [apiClient.test.ts](services/apiClient.test.ts) | 認証ヘッダー、エラー変換、レスポンス形式、リトライ、トークン保存 |
| 接続先 | [apiConfig.test.ts](services/apiConfig.test.ts) | 本番 URL の制約、開発時の localhost 解決 |
| API ラッパー | [apiWrappers.test.ts](services/apiWrappers.test.ts) | 冷蔵庫・買い物・利用回数・購読・保存レシピのリクエストと変換 |
| レシピ | [recipeService.test.ts](services/recipeService.test.ts) | ロケール解決、生成リクエスト、提案レスポンスの正規化 |
| スキャン | [scanService.test.ts](services/scanService.test.ts) | API 呼び出し、エラー、賞味期限のヘルパー |
| 広告報酬の保存 | [adRewardService.test.ts](services/adRewardService.test.ts) | 日次上限、報酬の追加・消費・復元 |
| 認証状態 | [AuthContext.test.tsx](contexts/AuthContext.test.tsx) | 初期化、ログイン、登録、ログアウト、アカウント削除 |
| 購読状態 | [PremiumContext.test.tsx](contexts/PremiumContext.test.tsx) | RevenueCat の設定、購入・復元、API との購読確認 |
| 冷蔵庫 | [FridgeContext.test.tsx](contexts/FridgeContext.test.tsx) | API / ローカルの CRUD、取得失敗、ウィジェット同期 |
| 買い物 | [ShoppingContext.test.tsx](contexts/ShoppingContext.test.tsx) | API / ローカル操作、楽観更新、失敗時のロールバック、重複実行防止 |
| カテゴリー表示 | [useFridgeCategories.test.ts](hooks/useFridgeCategories.test.ts) | アイコンと色の表示ユーティリティ |
| 賞味期限 | [expiryHelpers.test.ts](utils/expiryHelpers.test.ts) | 期限の判定、表示、並べ替え、絞り込み |
| 入力検証 | [validation.test.ts](utils/validation.test.ts) | アカウント・食材の入力検証 |
| 共通ヘルパー | [helpers.test.ts](utils/helpers.test.ts) | 日付や表示用データの変換 |

## 検証の範囲

API 通信、端末の保存領域、ネイティブ SDK などはテストに応じてモックを使用します。PKCE のテストは実際の Supabase SDK の認可 URL 生成も検証しますが、外部プロバイダーとのログインは実行しません。

広告の表示・報酬イベント、ストアでの購入・復元、OAuth とパスワードリセット、通知は、新しい preview ビルドを実機に入れて確認します。Jest の成功だけで本番サービスの設定や実機動作を確認済みとは扱いません。

## CI

[モバイル CI](../../../.github/workflows/ci.yml)は依存インストール、lint、TypeScript の型検査、`npm test -- --ci` を実行します。API のテストと隔離 DB での保存レシピ権限検証は [API の README](../../api/README.md#品質確認)と [RLS の説明](../../api/docs/RLS_EXPLANATION.md#本番-db-での確認)を参照してください。
