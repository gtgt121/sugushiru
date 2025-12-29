# Vercelデプロイガイド

## ⚠️ 重要な注意事項

**Vercelではフロントエンド（Next.js）のみをデプロイできます。PythonのFastAPIバックエンドはVercelでは動作しません。**

バックエンドを動かすには、以下のいずれかの方法が必要です：

1. **別のサービスにバックエンドをデプロイ**（推奨）
   - Railway: https://railway.app
   - Render: https://render.com
   - Fly.io: https://fly.io
   - AWS/GCP/Azure

2. **Next.jsのAPI Routesに移行**（大規模な作業が必要）

## デプロイ手順

### 方法1: Vercel CLIを使用（推奨）

1. Vercel CLIをインストール：
```bash
npm install -g vercel
```

2. プロジェクトルートでログイン：
```bash
vercel login
```

3. デプロイ：
```bash
vercel
```

4. 本番環境にデプロイ：
```bash
vercel --prod
```

### 方法2: GitHub連携（推奨）

1. GitHubにリポジトリをプッシュ
2. Vercelダッシュボード（https://vercel.com）で「New Project」をクリック
3. GitHubリポジトリを選択
4. プロジェクト設定：
   - **Framework Preset**: Next.js（自動検出されるはず）
   - **Root Directory**: `frontend`（重要！）
   - **Build Command**: `npm run build`（自動検出されるはず）
   - **Output Directory**: `.next`（自動検出されるはず）
   - **Install Command**: `npm install`（自動検出されるはず）

## 環境変数の設定

VercelダッシュボードまたはCLIで以下の環境変数を設定してください：

### 必須環境変数

1. **WORKOS_API_KEY**
   - WorkOS APIキー
   - WorkOSダッシュボードから取得

2. **WORKOS_CLIENT_ID**
   - WorkOS クライアントID
   - WorkOSダッシュボードから取得

3. **WORKOS_REDIRECT_URI**
   - WorkOS認証後のリダイレクトURI
   - 例: `https://your-app.vercel.app/api/auth/callback`
   - デプロイ後に実際のURLに更新してください

4. **NEXT_PUBLIC_API_URL**
   - バックエンドAPIのURL
   - 例: `https://your-backend-api.railway.app` または `https://api.yourdomain.com`
   - **重要**: バックエンドを別のサービスにデプロイした後のURLを設定

5. **NEXT_PUBLIC_FIREBASE_API_KEY**（Firebaseを使用している場合）
   - Firebase APIキー
   - Firebase Consoleから取得

### 環境変数の設定方法（CLI）

```bash
vercel env add WORKOS_API_KEY
vercel env add WORKOS_CLIENT_ID
vercel env add WORKOS_REDIRECT_URI
vercel env add NEXT_PUBLIC_API_URL
vercel env add NEXT_PUBLIC_FIREBASE_API_KEY
```

各環境変数を入力する際に、以下の環境を選択：
- Production
- Preview
- Development

### 環境変数の設定方法（ダッシュボード）

1. Vercelダッシュボードでプロジェクトを開く
2. 「Settings」→「Environment Variables」を選択
3. 各環境変数を追加
4. 環境（Production/Preview/Development）を選択して保存

## バックエンドのデプロイ（別サービス）

### Railwayでのデプロイ例

1. Railwayアカウントを作成: https://railway.app
2. 「New Project」→「Deploy from GitHub repo」を選択
3. リポジトリを選択
4. サービスを追加し、`backend`ディレクトリを選択
5. 環境変数を設定（データベースURL、APIキーなど）
6. デプロイ後、生成されたURLを`NEXT_PUBLIC_API_URL`に設定

### Renderでのデプロイ例

1. Renderアカウントを作成: https://render.com
2. 「New」→「Web Service」を選択
3. GitHubリポジトリを接続
4. 設定：
   - **Name**: sugushiru-backend
   - **Root Directory**: `backend`
   - **Environment**: Python 3
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. 環境変数を設定
6. デプロイ後、生成されたURLを`NEXT_PUBLIC_API_URL`に設定

## 注意事項

1. **バックエンドAPIのCORS設定**
   - バックエンドAPIのCORS設定で、Vercelのドメインを許可する必要があります
   - 例: `https://your-app.vercel.app`
   - `backend/app/main.py`の`cors_origins`に追加

2. **WorkOSリダイレクトURI**
   - WorkOSダッシュボードで、VercelのURLをリダイレクトURIとして登録してください
   - 例: `https://your-app.vercel.app/api/auth/callback`

3. **Cookie設定**
   - 本番環境では`secure: true`が設定されるため、HTTPSが必要です
   - Vercelは自動的にHTTPSを提供します

4. **ビルドエラー**
   - ビルドエラーが発生した場合は、Vercelのビルドログを確認してください
   - ローカルで`cd frontend && npm run build`を実行して確認できます

## カスタムドメインの設定（オプション）

1. Vercelダッシュボードで「Settings」→「Domains」を選択
2. カスタムドメインを追加
3. DNS設定を更新（Vercelの指示に従う）

## トラブルシューティング

### ビルドエラー
- `cd frontend && npm run build`をローカルで実行して確認
- 依存関係が正しくインストールされているか確認

### API接続エラー
- `NEXT_PUBLIC_API_URL`が正しく設定されているか確認
- バックエンドAPIが稼働しているか確認
- CORS設定を確認

### 認証エラー
- WorkOSのリダイレクトURIが正しく設定されているか確認
- `WORKOS_API_KEY`と`WORKOS_CLIENT_ID`が正しいか確認





