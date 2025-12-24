# WorkOSリダイレクトURI設定ガイド

## 「Invalid redirect URI」エラーの解決方法

このエラーは、WorkOSダッシュボードで設定されているリダイレクトURIと、アプリケーションから送信されているリダイレクトURIが一致していない場合に発生します。

## 現在のデプロイURL

最新のデプロイURLを確認するには：
```bash
vercel ls
```

または、Vercelダッシュボードで確認：
https://vercel.com/dashboard

## WorkOSダッシュボードでの設定手順

### 1. WorkOSダッシュボードにアクセス
https://dashboard.workos.com/ にログイン

### 2. リダイレクトURIを追加

1. **User Management** > **Environments** に移動
2. 使用している環境（**Production**）を選択
3. **Redirect URIs** セクションで、以下のURIを追加：

#### パターン1: 最新のデプロイURL（推奨）
最新のデプロイURLを確認して、以下の形式で追加：
```
https://document-sharing-service-XXXXX-sokubo-freedomcojs-projects.vercel.app/api/auth/callback
```

#### パターン2: すべてのデプロイURLを追加
Vercelでは、各デプロイごとに異なるURLが生成されるため、以下のパターンも追加できます：
```
https://document-sharing-service-*-sokubo-freedomcojs-projects.vercel.app/api/auth/callback
```

ただし、WorkOSはワイルドカードをサポートしていないため、**各デプロイURLを個別に追加**する必要があります。

#### パターン3: カスタムドメインを設定（推奨）
Vercelでカスタムドメインを設定すると、固定のリダイレクトURIを使用できます：

1. Vercelダッシュボードでプロジェクトを開く
2. **Settings** > **Domains** に移動
3. カスタムドメインを追加（例: `your-app.com`）
4. WorkOSダッシュボードに以下のURIを追加：
```
https://your-app.com/api/auth/callback
```

### 3. 開発環境用のリダイレクトURIも追加

ローカル開発用にも以下を追加：
```
http://localhost:3000/api/auth/callback
```

## リダイレクトURIの形式

リダイレクトURIは以下の形式である必要があります：
- プロトコル: `https://`（本番環境）または `http://`（ローカル開発）
- ドメイン: VercelのデプロイURLまたはカスタムドメイン
- パス: `/api/auth/callback`
- 末尾にスラッシュ（`/`）は不要

**正しい例:**
```
https://document-sharing-service-XXXXX-sokubo-freedomcojs-projects.vercel.app/api/auth/callback
```

**間違った例:**
```
https://document-sharing-service-XXXXX-sokubo-freedomcojs-projects.vercel.app/api/auth/callback/  ← 末尾のスラッシュは不要
http://document-sharing-service-XXXXX-sokubo-freedomcojs-projects.vercel.app/api/auth/callback  ← 本番環境ではhttpsが必要
```

## トラブルシューティング

### エラーが続く場合

1. **Vercelのログを確認**
   ```bash
   vercel logs https://your-deployment-url.vercel.app
   ```
   ログに表示されている `redirectUri` を確認してください。

2. **ブラウザの開発者ツールで確認**
   - ネットワークタブで `/api/auth/login` のリクエストを確認
   - レスポンスに含まれる `redirectUri` を確認

3. **WorkOSダッシュボードで確認**
   - 設定されているリダイレクトURIが、実際に使用されているURIと完全に一致しているか確認
   - 大文字小文字、スラッシュの有無など、細かい違いがないか確認

4. **カスタムドメインの設定を検討**
   - VercelのデプロイURLは変更される可能性があるため、カスタムドメインを設定することを強く推奨します

## 参考リンク

- [WorkOS Redirect URI Configuration](https://workos.com/docs/user-management/authentication/redirect-uris)
- [Vercel Custom Domains](https://vercel.com/docs/concepts/projects/domains)





