# WorkOS認証のクイック修正ガイド

## 現在の状況

認証コードが期限切れになるエラーが発生しています。これは、**WorkOSのダッシュボードでリダイレクトURIが正しく設定されていない**ことが原因です。

## 解決方法（必須）

### 1. WorkOSダッシュボードでの設定

1. [WorkOSダッシュボード](https://dashboard.workos.com/)にログイン
2. プロジェクトを選択
3. **SSO** → **Settings** に移動
4. **Redirect URIs** セクションを開く
5. 以下のURIを**正確に**追加：
   ```
   http://localhost:8000/api/auth/callback
   ```
6. **Save** をクリック

### 2. 重要な注意事項

- ✅ URIは**完全に一致**する必要があります
- ✅ 末尾のスラッシュ（`/`）は**含めない**でください
- ✅ プロトコル（`http://`）を含めてください
- ✅ ポート番号（`:8000`）を含めてください
- ✅ パス（`/api/auth/callback`）を含めてください

### 3. よくある間違い

❌ `http://localhost:3000/auth/callback` （間違い：フロントエンドのURL）
❌ `http://localhost:8000/api/auth/callback/` （間違い：末尾のスラッシュ）
❌ `localhost:8000/api/auth/callback` （間違い：プロトコルなし）
❌ `http://127.0.0.1:8000/api/auth/callback` （間違い：localhostと127.0.0.1は異なる）

✅ `http://localhost:8000/api/auth/callback` （正しい）

### 4. 設定後の確認

1. WorkOSのダッシュボードで、リダイレクトURIが正しく表示されているか確認
2. ブラウザで `http://localhost:3000/login` にアクセス
3. 「WorkOSでログイン」をクリック
4. 認証後、正常にログインできるか確認

### 5. まだエラーが発生する場合

バックエンドのログを確認：
```bash
docker-compose logs backend | grep -i "\[AUTH\]"
```

以下のようなログが表示されるはずです：
```
[AUTH] Received code: 01KDB4...
[AUTH] Redirect URI configured: http://localhost:8000/api/auth/callback
[AUTH] Code processed in 0.123s
[AUTH] Total processing time: 0.456s
```

もし `Redirect URI configured: http://localhost:3000/auth/callback` と表示される場合は、環境変数が正しく設定されていません。

## 現在の設定値

- **Client ID**: `client_01KA08MTV963KMER9V1G9VDTAF`
- **Redirect URI**: `http://localhost:8000/api/auth/callback`
- **Provider**: `authkit`

## サポート

問題が解決しない場合は、以下を確認してください：

1. WorkOSのダッシュボードでリダイレクトURIが正しく設定されているか
2. バックエンドのログで、実際に使用されているリダイレクトURIを確認
3. WorkOSの公式ドキュメント: https://workos.com/docs

