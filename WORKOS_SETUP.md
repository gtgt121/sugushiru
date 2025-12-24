# WorkOS設定ガイド

## 「Invalid client ID」エラーの解決方法

このエラーは、WorkOSダッシュボードでリダイレクトURIが正しく設定されていない場合に発生します。

## 必要な設定

### 1. WorkOSダッシュボードでのリダイレクトURI設定

WorkOSダッシュボード（https://dashboard.workos.com/）にログインし、以下の手順でリダイレクトURIを追加してください：

1. **User Management** > **Environments** に移動
2. 使用している環境（Production/Development）を選択
3. **Redirect URIs** セクションで、以下のURIを追加：

#### 本番環境（Vercel）
```
https://document-sharing-service-5a3fgzz0n-sokubo-freedomcojs-projects.vercel.app/api/auth/callback
```

または、カスタムドメインを設定している場合：
```
https://your-custom-domain.com/api/auth/callback
```

#### 開発環境（ローカル）
```
http://localhost:3000/api/auth/callback
```

### 2. クライアントIDの確認

現在設定されているクライアントID:
- `client_01KA08MTV963KMER9V1G9VDTAF`

WorkOSダッシュボードで、このクライアントIDが正しく設定されているか確認してください。

### 3. 環境変数の確認

Vercelの環境変数が正しく設定されているか確認：

```bash
vercel env ls
```

以下の環境変数が設定されている必要があります：
- `WORKOS_API_KEY`
- `WORKOS_CLIENT_ID`
- `NEXT_PUBLIC_WORKOS_CLIENT_ID`

### 4. 再デプロイ

環境変数を更新した後、再デプロイしてください：

```bash
vercel --prod
```

## トラブルシューティング

### エラーが続く場合

1. **WorkOSダッシュボードでクライアントIDを確認**
   - User Management > Environments > 環境を選択
   - Client IDが `client_01KA08MTV963KMER9V1G9VDTAF` と一致しているか確認

2. **リダイレクトURIの形式を確認**
   - 末尾にスラッシュ（`/`）がないか確認
   - プロトコル（`https://`）が正しいか確認
   - パスが `/api/auth/callback` であることを確認

3. **Vercelのログを確認**
   ```bash
   vercel logs https://your-deployment-url.vercel.app
   ```

4. **ブラウザのコンソールを確認**
   - ブラウザの開発者ツールでエラーメッセージを確認

## 参考リンク

- [WorkOS Documentation](https://workos.com/docs)
- [WorkOS Redirect URI Configuration](https://workos.com/docs/user-management/authentication/redirect-uris)





