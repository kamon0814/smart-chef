# EAS ビルドプロファイルの使い分け

| プロファイル | いつ使う | 配布方法 | API接続先 | 主な用途 |
|-------------|----------|----------|-----------|----------|
| **development** | 日常開発 | 内部のみ（インストール用リンク） | ローカル `http://localhost:3000` | 実機で開発。PCで `npm run dev` したAPIに繋ぐ。Expo Dev Client 入り。 |
| **preview** | 本番APIでテストしたいとき | 内部のみ（インストール用リンク or 配布URL） | 本番 `https://smart-chef-api-tcjg.onrender.com` | ストア審査なしで「本番と同じ環境」を試す。TestFlight には出さない。 |
| **production** | 審査提出・リリース用 | **App Store Connect / TestFlight** に提出 | 本番（上記と同じ） | **TestFlight 配布・App Store 申請**用。ビルド番号が自動で上がる。 |

## まとめ

- **TestFlight 用 = production ビルド** を提出する。
- **preview** は「本番APIに繋いだビルドを、ストア経由ではなく自分用に配布して試す」とき。
- **development** は「実機で開発するとき（API はローカル）」用。

コマンド例:
- TestFlight 提出用: `npm run build:ios:production` → 完了後 `eas submit --platform ios --latest`
- 本番APIで内部テスト: `npm run build:ios:preview`
- 開発用実機ビルド: `npm run build:ios:development`
