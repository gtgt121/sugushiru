# Vercel環境変数設定ガイド

## 必要な環境変数

以下の環境変数をVercelに設定する必要があります：

### 1. WORKOS_API_KEY
- WorkOSダッシュボードから取得
- ビルド時に必要

### 2. WORKOS_CLIENT_ID
- WorkOSダッシュボードから取得
- ビルド時に必要

### 3. WORKOS_REDIRECT_URI
- デプロイ後のURLに基づいて設定
- 例: `https://your-app.vercel.app/api/auth/callback`
- 最初のデプロイ後、実際のURLに更新してください

### 4. NEXT_PUBLIC_API_URL
- バックエンドAPIのURL
- 例: `https://your-backend-api.com`

### 5. NEXT_PUBLIC_FIREBASE_API_KEY
- Firebase Consoleから取得
- Firebase APIキー

## 環境変数の設定方法

### 方法1: Vercel CLIを使用（推奨）

```bash
cd frontend
vercel env add WORKOS_API_KEY
vercel env add WORKOS_CLIENT_ID
vercel env add WORKOS_REDIRECT_URI
vercel env add NEXT_PUBLIC_API_URL
vercel env add NEXT_PUBLIC_FIREBASE_API_KEY
```

各コマンドを実行すると、以下の質問が表示されます：
1. 環境変数の値: 実際の値を入力
2. 環境の選択: Production, Preview, Development を選択（全て選択することを推奨）

### 方法2: Vercelダッシュボードを使用

1. https://vercel.com にログイン
2. プロジェクトを選択
3. 「Settings」→「Environment Variables」をクリック
4. 各環境変数を追加：
   - Key: 環境変数名（例: `WORKOS_API_KEY`）
   - Value: 実際の値
   - Environment: Production, Preview, Development を選択
5. 「Save」をクリック

## 注意事項

- `WORKOS_REDIRECT_URI`は、最初のデプロイ後に実際のURLに更新する必要があります
- 環境変数を設定した後、再度デプロイする必要があります
- 本番環境のURLが確定したら、WorkOSダッシュボードでもリダイレクトURIを更新してください

