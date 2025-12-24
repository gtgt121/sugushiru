# Vercelデプロイ手順

## 1. 環境変数の設定

VercelダッシュボードまたはCLIで以下の環境変数を設定してください。

### Vercelダッシュボードで設定する場合:

1. https://vercel.com/dashboard にアクセス
2. `document-sharing-service` プロジェクトを選択
3. **Settings** > **Environment Variables** に移動
4. 以下の環境変数を追加（各環境: Production, Preview, Development すべてに設定）:

#### WorkOS
- `WORKOS_API_KEY`: WorkOSのAPIキー
- `WORKOS_CLIENT_ID`: WorkOSのクライアントID
- `NEXT_PUBLIC_WORKOS_CLIENT_ID`: WorkOSのクライアントID（公開用）

#### Firebase
- `FIREBASE_SERVICE_ACCOUNT_KEY`: Firebaseサービスアカウントキー（JSON文字列、1行に圧縮）
  - ファイル `sugushiru-48277-firebase-adminsdk-fbsvc-d0be314cc6.json` の内容を1行のJSON文字列として設定
  - 例: `{"type":"service_account","project_id":"sugushiru-48277",...}`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`: `sugushiru-48277`

#### Dify
- `DIFY_API_KEY`: DifyのAPIキー
- `DIFY_API_URL`: DifyのAPI URL（オプション、デフォルト: `https://api.dify.ai/v1`）

### Vercel CLIで設定する場合:

```bash
# WorkOS
vercel env add WORKOS_API_KEY production
vercel env add WORKOS_CLIENT_ID production
vercel env add NEXT_PUBLIC_WORKOS_CLIENT_ID production

# Firebase
vercel env add FIREBASE_SERVICE_ACCOUNT_KEY production
# （JSON文字列を貼り付け）
vercel env add NEXT_PUBLIC_FIREBASE_PROJECT_ID production
# （値: sugushiru-48277）

# Dify
vercel env add DIFY_API_KEY production
vercel env add DIFY_API_URL production
```

## 2. デプロイ

環境変数を設定した後、以下のコマンドでデプロイします:

```bash
vercel --prod
```

または、Vercelダッシュボードから **Deployments** タブで再デプロイを実行してください。

## 3. WorkOSのリダイレクトURI設定

Vercelにデプロイした後、WorkOSダッシュボードでリダイレクトURIを追加してください:

- 本番環境のURL: `https://your-project.vercel.app/api/auth/callback`

## 注意事項

- 環境変数は Production, Preview, Development のすべての環境に設定することを推奨します
- `FIREBASE_SERVICE_ACCOUNT_KEY` は機密情報のため、慎重に扱ってください
- デプロイ後、アプリケーションが正常に動作するか確認してください





