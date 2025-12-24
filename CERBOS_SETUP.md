# Cerbos権限管理セットアップガイド

## 概要

チーム作成・管理機能にCerbosによる権限管理を実装しました。これにより、チームの作成、閲覧、編集、削除、メンバー管理などの操作に対して、ロールベースのアクセス制御（RBAC）が適用されます。

## 実装内容

### 1. サーバーサイドCerbosクライアント

`lib/cerbos-server.ts` にサーバーサイド用のCerbosクライアントを実装しました。以下の機能を提供します：

- `canCreateTeam()`: チーム作成権限チェック
- `canViewTeam()`: チーム閲覧権限チェック
- `canEditTeam()`: チーム編集権限チェック
- `canDeleteTeam()`: チーム削除権限チェック
- `canInviteMember()`: メンバー招待権限チェック
- `canManageMembers()`: メンバー管理権限チェック

### 2. APIエンドポイントへの統合

以下のAPIエンドポイントにCerbos権限チェックを追加しました：

- `POST /api/teams`: チーム作成
- `GET /api/teams`: チーム一覧取得（既存の実装を維持）
- `GET /api/teams/[id]`: チーム情報取得（新規追加）
- `PUT /api/teams/[id]`: チーム更新（新規追加）
- `DELETE /api/teams/[id]`: チーム削除（新規追加）
- `GET /api/teams/[id]/members`: メンバー一覧取得
- `POST /api/teams/[id]/members`: メンバー招待
- `PUT /api/teams/[id]/members/[userId]`: メンバー情報更新
- `DELETE /api/teams/[id]/members/[userId]`: メンバー削除

## 権限ポリシー

現在の権限ポリシーは `cerbos/policies/team.yaml` で定義されています：

| 役割 | 閲覧 | 編集 | 削除 | 招待 | メンバー管理 |
|------|------|------|------|------|-------------|
| オーナー | ✓ | ✓ | ✓ | ✓ | ✓ |
| 管理者 | ✓ | - | - | ✓ | ✓ |
| メンバー | ✓ | - | - | - | - |
| ゲスト | ✓ | - | - | - | - |

## セットアップ手順

### 1. Cerbosの起動

#### Docker Composeを使用する場合

```bash
docker-compose up -d cerbos
```

#### 直接Dockerで起動する場合

```bash
docker run --rm --name cerbos \
  -v $(pwd)/cerbos/policies:/policies \
  -p 3592:3592 \
  ghcr.io/cerbos/cerbos:latest
```

### 2. 環境変数の設定

`.env.local` に以下を追加：

```env
CERBOS_HOST=localhost:3592
```

本番環境（Vercel）では、環境変数に以下を設定：

```bash
vercel env add CERBOS_HOST production
# 値: your-cerbos-host:3592 または https://your-cerbos-host
```

### 3. 動作確認

1. Cerbosが起動していることを確認：
   ```bash
   curl http://localhost:3592/api/check/resources \
     -H "Content-Type: application/json" \
     -d '{"principal":{"id":"test","roles":[],"attr":{}},"resources":[{"resource":{"kind":"team","id":"test","attr":{}},"actions":["view"]}]}'
   ```

2. アプリケーションを起動して、チーム作成・管理機能をテスト

## 開発環境での動作

Cerbosサービスが利用できない場合（開発環境など）、以下の動作になります：

- **権限チェックが失敗した場合**: デフォルトで `false` を返す（セキュア）
- **Cerbosサービスに接続できない場合**: 開発環境では `true` を返す（開発の利便性のため）

本番環境では、必ずCerbosサービスを起動してください。

## カスタマイズ

### チーム作成権限の制限

現在、誰でもチームを作成できます。管理者のみが作成可能にする場合は、`lib/cerbos-server.ts` の `canCreateTeam()` 関数を修正してください：

```typescript
export async function canCreateTeam(userId: string, userRole: string = "member"): Promise<boolean> {
  // 管理者のみが作成可能にする場合
  return userRole === "admin" || userRole === "owner"
}
```

### 権限ポリシーの変更

`cerbos/policies/team.yaml` を編集して、権限ポリシーを変更できます。変更後、Cerbosサービスを再起動してください：

```bash
docker-compose restart cerbos
```

## トラブルシューティング

### Cerbosに接続できない

1. Cerbosサービスが起動しているか確認：
   ```bash
   docker ps | grep cerbos
   ```

2. ポート3592が開いているか確認：
   ```bash
   curl http://localhost:3592/api/check/resources
   ```

3. 環境変数 `CERBOS_HOST` が正しく設定されているか確認

### 権限チェックが常に失敗する

1. Cerbosのログを確認：
   ```bash
   docker logs cerbos
   ```

2. ポリシーファイルの構文エラーを確認：
   ```bash
   docker exec cerbos cerbos compile /policies
   ```

3. リクエストの形式が正しいか確認（`lib/cerbos-server.ts` のログを確認）

## 参考リンク

- [Cerbos公式ドキュメント](https://docs.cerbos.dev/)
- [Cerbos APIリファレンス](https://docs.cerbos.dev/api/check_resources)




