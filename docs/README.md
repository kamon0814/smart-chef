# 公開ドキュメント

このフォルダには、アプリの構成とセットアップの概要を説明する資料を置きます。審査アカウント、運用チェックリスト、障害調査メモは公開リポジトリ外で管理します。

最終照合日：2026年10月3日。README と関連文書を、リポジトリの現行ソース・設定・テストに照合しています。記載する動作はこのコードの仕様です。本番への反映や実機での確認状況は、[デプロイ手順の確認範囲](PRODUCTION_API_SETUP.md#確認できている範囲)を参照してください。

- [EAS ビルドプロファイル](EAS_BUILD_PROFILES.md)
- [環境の分離](ENVIRONMENT_SEPARATION.md)
- [API のデプロイ設定](PRODUCTION_API_SETUP.md)
- [技術構成](../apps/api/docs/TECH_STACK_EXPLANATION.md)
- [セキュリティ設計](../apps/api/docs/SECURITY_ARCHITECTURE.md)
- [RLS の適用範囲](../apps/api/docs/RLS_EXPLANATION.md)
- [プライバシーポリシー](privacy-policy.html)

全体像と起動方法は[ルート README](../README.md)を参照してください。

## 文書の確認元

| 内容 | 一次情報 |
| --- | --- |
| API の設定・起動 | [env.ts](../apps/api/src/config/env.ts)、[package.json](../apps/api/package.json)、[server.ts](../apps/api/src/server.ts) |
| DB のスキーマと権限 | [Prisma スキーマ](../apps/api/prisma/schema.prisma)、[マイグレーション](../apps/api/prisma/migrations/)、[RLS の説明](../apps/api/docs/RLS_EXPLANATION.md) |
| OAuth とパスワードリセット | [モバイル認証](../apps/mobile/services/authService.ts)、[Supabase 設定](../apps/mobile/services/supabase.ts)、[API の認証ルート](../apps/api/src/routes/authRoutes.ts) |
| ビルド・配布 | [eas.json](../apps/mobile/eas.json)、[モバイル package.json](../apps/mobile/package.json) |
| テスト | [モバイルのテストガイド](../apps/mobile/__tests__/README.md)、[API CI](../.github/workflows/api-ci.yml)、[モバイル CI](../.github/workflows/ci.yml) |
| データの取扱い | [プライバシーポリシー](privacy-policy.html)、[アプリ内の同じ文面](../apps/mobile/app/privacy-policy.tsx)、認証・通知・広告・課金の実装 |

外部サービスの説明は、[Supabase の接続方法](https://supabase.com/docs/guides/database/connecting-to-postgres)、[PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)、[Expo のビルドプロファイル](https://docs.expo.dev/build/eas-json/)、[OpenAI のデータ管理](https://developers.openai.com/api/docs/guides/your-data)、[Google Mobile Ads SDK のデータ取扱い](https://developers.google.com/admob/ios/privacy/data-disclosure)、[RevenueCat のデータ取扱い](https://www.revenuecat.com/docs/platform-resources/apple-platform-resources/apple-app-privacy)の公式資料も確認しています。

設定・経路・テストを変更したときは、対応する文書を同じ変更で更新し、リンク先とコマンドも確認します。実装予定の機能や過去の構成は、現行仕様の説明に含めません。
