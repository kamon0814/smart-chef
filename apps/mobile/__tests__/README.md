# テストガイド

## セットアップ

### 1. 依存関係のインストール

```bash
npm ci
```

新規にセットアップする場合のみ、以下で Jest 関連を追加してください。

```bash
npm install --save-dev jest jest-expo @types/jest
```

### 2. Jest 設定（このリポジトリは設定済み）

- `package.json` の scripts:
  - `test`
  - `test:watch`
  - `test:coverage`
- `jest.config.js`:
  - `preset: "jest-expo"`
  - `watchman: false`
  - `moduleNameMapper` で `@/` エイリアス対応

## テストの実行

```bash
# すべてのテストを実行
npm test

# watchモードで実行
npm run test:watch

# カバレッジ付きで実行
npm run test:coverage

# 特定のファイルのみ実行
npm test expiryHelpers.test
```

## テストファイルの構成

```
__tests__/
├── README.md                     # このファイル
├── services/
│   ├── authService.test.ts       # 認証サービス（トークン/ログイン/更新）
│   ├── apiClient.test.ts         # APIクライアント（認証・エラー・リトライ）
│   ├── apiConfig.test.ts         # API URL 解決ロジック
│   ├── apiWrappers.test.ts       # fridge/shopping/usage/subscription/savedRecipes
│   ├── recipeService.test.ts     # レシピ生成・提案API
│   └── scanService.test.ts       # 食材スキャンサービス
├── hooks/
│   └── useFridgeCategories.test.ts # カテゴリー表示ユーティリティ
├── contexts/
│   ├── AuthContext.test.tsx      # 認証コンテキスト
│   └── PremiumContext.test.tsx   # サブスクコンテキスト
├── utils/
│   ├── expiryHelpers.test.ts    # 期限判定ユーティリティのテスト
│   └── validation.test.ts        # バリデーションのテスト
```

## 実装済みテスト

### ✅ `utils/expiryHelpers.test.ts`

期限判定ユーティリティの包括的なテスト：

- `getExpiryStatus()` - ステータス判定
- `getDaysUntilExpiry()` - 日数計算
- `getExpiryLabel()` - ラベル生成
- `getExpiryColor()` - 色取得
- `getExpiryBadgeText()` - バッジテキスト
- `sortByExpiry()` - ソート
- `filterByExpiryStatus()` - フィルタリング
- `groupByExpiryStatus()` - グループ化
- `getExpirySummary()` - サマリー生成

### ✅ `utils/validation.test.ts`

バリデーション関数の包括的なテスト：

- `validateEmail()` - メールアドレス検証
- `validatePassword()` - パスワード検証
- `calculatePasswordStrength()` - パスワード強度計算
- `validateName()` - 名前検証
- `validateFoodItemName()` - 食材名検証
- `validateQuantity()` - 数量検証
- `validateExpiryDate()` - 賞味期限検証
- `validateCategory()` - カテゴリー検証
- `validateFoodItemForm()` - 食材フォーム検証
- `validateLoginForm()` - ログインフォーム検証
- `validateRegisterForm()` - 登録フォーム検証

### ✅ `services/apiClient.test.ts`

- 認証ヘッダー付与
- 401/429/アプリケーションエラーの変換
- JSON/テキストレスポンス処理
- 非冪等/冪等リクエストの再試行挙動
- トークン保存ヘルパー

### ✅ `services/authService.test.ts`

- トークン保存/取得/削除
- Google/Apple認証の利用可否・設定
- メール認証（ログイン/ログアウト/パスワードリセット）
- アクセストークン更新・有効性チェック

### ✅ `services/apiConfig.test.ts`

- 本番環境のセキュリティ制約（未設定/localhost/http）
- 開発環境の localhost 解決（Android エミュレータ/実機）

### ✅ `services/apiWrappers.test.ts`

- `fridgeApi` / `shoppingApi` / `usageApi` / `subscriptionApi` / `savedRecipesApi`
- エンドポイント、payload、レスポンス変換

### ✅ `services/recipeService.test.ts`

- ロケール解決（保存設定 / system / フォールバック）
- レシピ提案レスポンスの正規化

### ✅ `services/scanService.test.ts`

- スキャンAPI呼び出し
- ヘルパー関数（賞味期限計算・デフォルト日数）

### ✅ `contexts/AuthContext.test.tsx`

- 初期認証チェック
- login/register の結果変換
- logout の継続性（情報削除失敗時）
- Google/Appleログインの反映と例外伝播
- deleteAccount 後の状態更新

### ✅ `contexts/PremiumContext.test.tsx`

- RevenueCat 利用可否による分岐
- 初期 configure/refresh/listener 登録
- 購入/復元時の結果反映と backend verify 同期

## 今後のテスト追加

### 高優先度

1. **`contexts/FridgeContext.test.tsx`**

   - API/ローカル分岐での CRUD テスト
   - reload と getItemById のテスト
   - widget 同期のテスト

2. **`contexts/ShoppingContext.test.tsx`**

   - 楽観更新と失敗時ロールバック
   - runOnce（重複実行防止）のテスト
   - API/ローカル分岐のテスト

3. **`contexts/RewardAdContext.test.tsx`**

   - 広告ロード/表示/報酬付与フロー
   - Expo Go 非対応時のフォールバック
   - listener とクリーンアップのテスト

4. **`hooks/useFridgeCategories.test.ts`**

   - カテゴリー追加/削除のテスト
   - カスタムカテゴリーの永続化テスト
   - エラーハンドリングのテスト

### 中優先度

5. **コンポーネントテスト**

   - `components/common/` の UI コンポーネント
   - レンダリングテスト
   - ユーザー操作のテスト

6. **統合テスト**
   - 画面間の連携テスト
   - データフローのテスト

### 低優先度

7. **E2E テスト**
   - Detox または Maestro を使用
   - ユーザーシナリオのテスト

## ベストプラクティス

1. **テスト名は日本語でも可**

   - describe: 機能名やクラス名
   - it: 具体的な動作や期待値

2. **AAA パターン**

   - Arrange: テストデータの準備
   - Act: テスト対象の実行
   - Assert: 結果の検証

3. **独立性**

   - 各テストは独立して実行可能
   - 他のテストに依存しない

4. **モック**

   - 外部依存をモック化
   - AsyncStorage, API 呼び出しなど

5. **カバレッジ目標**
   - ユーティリティ関数: 90%以上
   - サービス層: 80%以上
   - コンポーネント: 70%以上

## 参考資料

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Testing Library](https://testing-library.com/docs/react-native-testing-library/intro/)
- [Expo Testing](https://docs.expo.dev/develop/unit-testing/)
