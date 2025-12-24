# Vercel環境変数設定ガイド

以下の環境変数をVercelのダッシュボードまたはCLIで設定してください。

## 必須環境変数

### WorkOS
- `WORKOS_API_KEY`: WorkOSのAPIキー
- `WORKOS_CLIENT_ID`: WorkOSのクライアントID
- `NEXT_PUBLIC_WORKOS_CLIENT_ID`: WorkOSのクライアントID（公開用）

### Firebase
- `FIREBASE_SERVICE_ACCOUNT_KEY`: Firebaseサービスアカウントキー（JSON文字列、1行に圧縮）
  - 例: `{"type":"service_account","project_id":"sugushiru-48277",...}`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`: FirebaseプロジェクトID（例: `sugushiru-48277`）

### Dify
- `DIFY_API_KEY`: DifyのAPIキー
- `DIFY_API_URL`: DifyのAPI URL（オプション、デフォルト: `https://api.dify.ai/v1`）

## 環境変数の設定方法

### Vercel CLIで設定する場合:
```bash
vercel env add WORKOS_API_KEY production
vercel env add WORKOS_CLIENT_ID production
vercel env add NEXT_PUBLIC_WORKOS_CLIENT_ID production
vercel env add FIREBASE_SERVICE_ACCOUNT_KEY production
vercel env add NEXT_PUBLIC_FIREBASE_PROJECT_ID production
vercel env add DIFY_API_KEY production
vercel env add DIFY_API_URL production
```

### Vercelダッシュボードで設定する場合:
1. https://vercel.com/dashboard にアクセス
2. プロジェクトを選択
3. Settings > Environment Variables に移動
4. 上記の環境変数を追加





