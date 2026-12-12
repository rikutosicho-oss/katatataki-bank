# 肩たたき銀行

肩たたき券を発行・管理するNext.jsアプリです。

## 機能
- 肩たたき券の発行（回数・有効期限・5桁パスコード）
- 12桁シリアル番号とQRコードの発行
- パスコード照合、有効期限・利用済み確認
- APIへのアクセス頻度制限

## ローカル起動
1. Node.jsをインストール
2. `npm install`
3. `.env.example` を `.env.local` にコピー
4. Vercel KVの接続情報を設定
5. 32文字以上のランダムな文字列を `SALT` に設定
6. `npm run dev`

## Vercelへの公開
GitHubリポジトリをVercelにImportし、Vercel KVを接続して環境変数を設定してからDeployしてください。

## 環境変数
`KV_URL`、`KV_REST_API_URL`、`KV_REST_API_TOKEN`、`KV_REST_API_READ_ONLY_TOKEN`、`SALT`

注意：5桁のパスコードは短いため、重要な個人情報や金銭を扱う用途には使わないでください。実際の秘密値やトークンはGitHubにコミットしないでください。
