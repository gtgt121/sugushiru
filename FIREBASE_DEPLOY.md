# Firebase Hosting デプロイ手順

このドキュメントでは、Next.jsアプリケーションをFirebase Hostingに静的エクスポートとしてデプロイする手順を説明します。

## 📋 概要

このアプリケーションは**静的エクスポート**形式でFirebase Hostingにデプロイされます。

- ✅ 簡単にデプロイできる
- ✅ 高速なパフォーマンス
- ✅ 低コスト
- ⚠️ API Routes（`/api/*`）は使用できません（別のバックエンドサービスが必要）

## 🚀 デプロイ手順

### 1. Firebase CLIのインストール

```bash
npm install -g firebase-tools
```

### 2. Firebaseにログイン

```bash
firebase login
```

ブラウザが開き、Googleアカウントでログインします。

### 3. プロジェクトディレクトリに移動

```bash
cd document-sharing-service
```

### 4. デプロイ

一括実行（推奨）：

```bash
npm run firebase:deploy
```

このコマンドは以下を自動実行します：
1. `FIREBASE_DEPLOY=true`環境変数を設定してNext.jsを静的エクスポート形式でビルド
2. `out`ディレクトリに静的ファイルを生成
3. Firebase Hostingにデプロイ

または、手動で実行する場合：

```bash
# 静的エクスポート形式でビルド
npm run build:firebase

# デプロイ
firebase deploy --only hosting
```

### 5. デプロイ確認

デプロイが完了すると、以下のようなURLが表示されます：

```
✔  Deploy complete!

Project Console: https://console.firebase.google.com/project/sugushiru-48277/overview
Hosting URL: https://sugushiru-48277.web.app
```

## 🔧 トラブルシューティング

### ビルドエラーが発生する場合

```bash
npm run build:firebase
```

を実行して、エラーメッセージを確認してください。

### デプロイエラーが発生する場合

```bash
firebase deploy --only hosting --debug
```

を実行して、詳細なログを確認してください。

### Firebase CLIがインストールされていない場合

```bash
npm install -g firebase-tools
```

### Firebaseにログインしていない場合

```bash
firebase login
```

## 📝 注意事項

- 静的エクスポートでは、`/api/*`エンドポイントは動作しません
- バックエンドAPIが必要な場合は、別のサービス（Cloud Functions、Cloud Run、別のサーバーなど）を使用してください
- 環境変数はビルド時に`.env.local`から読み込まれます。本番環境用の環境変数は、`.env.production`ファイルを作成するか、Firebase Hostingの設定で管理してください

## 📚 参考リンク

- [Firebase Hosting ドキュメント](https://firebase.google.com/docs/hosting)
- [Next.js 静的エクスポート ドキュメント](https://nextjs.org/docs/app/building-your-application/deploying/static-exports)
- [Firebase CLI リファレンス](https://firebase.google.com/docs/cli)
