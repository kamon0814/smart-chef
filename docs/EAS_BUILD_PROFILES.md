# EAS ビルドプロファイル

設定の一次情報は [eas.json](../apps/mobile/eas.json)です。以下はその build / submit 設定に対応しています。[Expo のプロファイル説明](https://docs.expo.dev/build/eas-json/)も参照してください。

| プロファイル | 用途 | 配布方法 | API 接続先 | 開発フラグ |
| --- | --- | --- | --- | --- |
| development | 開発クライアントでの実機開発 | internal | ローカル API | true |
| preview | 実機での配布前確認 | internal | 本番 API | false |
| production | TestFlight / ストア向け | store（既定値） | 本番 API | false |
| production-ad-debug | テスト広告 ID を使う確認用ビルド | store（既定値） | 本番 API | false |

preview は本番 API に接続するため、DB に書き込む操作は本番データに反映されます。現在の設定に独立したステージング接続先はありません。

preview / production / production-ad-debug は `environment=production` を明示し、同じ EAS production 環境の Supabase・課金設定を読み込みます。API の接続先と開発フラグは各プロファイルの `env` で設定します。

production と production-ad-debug は autoIncrement が有効です。production-ad-debug は `EXPO_PUBLIC_ADMOB_USE_TEST_IDS=true` を設定します。ビルド番号の管理は `cli.appVersionSource=remote` です。

## 実行場所とコマンド

apps/mobile から実行します。

~~~bash
# 開発用
npm run build:ios:development

# 内部配布用
npm run build:ios:preview

# TestFlight / ストア向け
npm run build:ios:production

# テスト広告の確認用
npx eas-cli build --platform ios --profile production-ad-debug
~~~

Android は package.json の `build:android:development` / `build:android:preview` / `build:android:production` を使います。

## iOS の提出

eas.json の submit.production に App Store Connect のアプリ ID を設定しています。提出対象の production ビルドを選択します。

~~~bash
npx eas-cli submit --platform ios --profile production
~~~

production-ad-debug も store 配布形式なので、提出するビルドを取り違えないよう ID とプロファイルを確認してください。提出先の設定やストア上の処理状態は EAS / App Store Connect 側で確認します。
