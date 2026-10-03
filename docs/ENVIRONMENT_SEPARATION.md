# 開発・配布ビルドの環境分離

実際の設定値の一次情報は [apps/mobile/eas.json](../apps/mobile/eas.json) です。この文書は値を複製せず、各プロファイルの役割を説明します。

| プロファイル | 用途 | 接続先 | 開発フラグ |
| --- | --- | --- | --- |
| development | 開発用クライアント | ローカル API | true |
| preview | 実機での配布前確認 | 本番 API | false |
| production | TestFlight / ストア向け | 本番 API | false |
| production-ad-debug | テスト広告 ID での確認 | 本番 API | false |

ローカル開発では apps/mobile/.env.development.example を .env にコピーします。実機では localhost が PC を指さないため、端末から到達できる API URL に変えます。preview / production / production-ad-debug のビルドでは eas.json の HTTPS URL を使用します。preview も本番 API に接続し、独立したステージング環境は設定していません。各プロファイルの配布形式とコマンドは [EAS ビルドプロファイル](EAS_BUILD_PROFILES.md)を参照してください。

## 公開値と秘密値

EXPO_PUBLIC_ で始まる設定はアプリに組み込まれます。Supabase の anon キー、OAuth クライアント ID、RevenueCat の Public SDK Key は公開前提の値です。OpenAI キー、DB 接続文字列、Supabase の service_role キー、RevenueCat の Secret API key と Webhook シークレットは [API 側の環境変数](../apps/api/.env.example)にだけ置きます。実際の .env は Git に含めません。

## 配布前の確認

1. eas.json の preview / production が正しい HTTPS API と false の開発フラグを指す。
2. [API の /health](PRODUCTION_API_SETUP.md#5-起動確認必須) が応答する。
3. preview ビルドを実機に入れ、起動、ログイン、DB を使う処理、AI の処理を確認する。
4. 問題がなければ production ビルドを作る。

ネイティブ依存やアプリ設定を変更した場合は、新しい EAS ビルドを作って検証します。
