# Vercelデプロイ状況

## ✅ 設定済みの環境変数

以下の環境変数は自動的に設定されました:

- ✅ `FIREBASE_SERVICE_ACCOUNT_KEY` (Production, Preview, Development)
- ✅ `NEXT_PUBLIC_FIREBASE_PROJECT_ID` (Production, Preview, Development)

## ⚠️ 設定が必要な環境変数

以下の環境変数をVercelで設定してください:

### WorkOS
```bash
vercel env add WORKOS_API_KEY production
vercel env add WORKOS_CLIENT_ID production
vercel env add NEXT_PUBLIC_WORKOS_CLIENT_ID production
```

### Dify
```bash
vercel env add DIFY_API_KEY production
vercel env add DIFY_API_URL production  # オプション
```

## デプロイ方法

環境変数を設定した後、以下のコマンドでデプロイします:

```bash
vercel --prod
```

または、Vercelダッシュボードから再デプロイを実行してください。

## WorkOSのリダイレクトURI設定

デプロイ後、WorkOSダッシュボードで以下のリダイレクトURIを追加してください:

- 本番環境: `https://your-project.vercel.app/api/auth/callback`

## 現在のデプロイ状況

- プロジェクトURL: https://document-sharing-service-sokubo-freedomcojs-projects.vercel.app
- ステータス: 環境変数未設定のためエラー

環境変数を設定してから再デプロイしてください。





