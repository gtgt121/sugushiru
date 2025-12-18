# スグシル - チーム向けドキュメント共有 & AIアシスタント

「すぐに資料を共有し、すぐにAIに聞ける」ワンストップのチームコラボレーションツール

## 機能概要

### 1. 資料管理（共有ドライブ）
- PDF、Word、Excel、PowerPoint、画像など多様なファイル形式に対応
- ドラッグ&ドロップアップロード
- グリッドビュー・リストビュー切り替え
- タグ付け、お気に入り機能
- フォルダ階層管理
- 共有リンク生成

### 2. AIチャット
- Dify APIを介したGPT-5による対話
- **チーム共有チャット**: チームメンバー全員が閲覧・参加可能
- **個人チャット**: プライベートな会話
- ストリーミングレスポンス
- RAG（検索拡張生成）による資料ベースの回答
- 会話履歴の保存
- メッセージの評価（👍/👎）
- Markdown/PDFエクスポート

### 3. チーム管理
- チーム作成・編集・削除
- メンバー招待（メールアドレス）
- 役割管理（オーナー/管理者/メンバー/ゲスト）
- 役職と部署の設定
- メンバー権限の変更

### 4. 会話検索
- 過去の会話履歴を全文検索
- 高度なフィルター
  - 種類（会話/メッセージ）
  - 資料
  - 日付範囲
- ハイライト表示
- 検索結果から会話へのジャンプ

### 5. 権限管理（Cerbos）
- 役割ベースのアクセス制御（RBAC）
- 部署・役職による細かい権限管理
- リソース別の権限ポリシー
  - 資料：閲覧/編集/削除/共有
  - 会話：閲覧/編集/削除
  - チーム：閲覧/編集/削除/招待/メンバー管理

## 技術スタック

### フロントエンド
- **Next.js 16** (App Router)
- **TypeScript**
- **Tailwind CSS v4**
- **shadcn/ui**
- **SWR** (データフェッチング)

### バックエンド
- **Python** (FastAPI推奨)
- **Firebase** (Firestore + Storage)
- **Dify API** (AIチャット)
- **WorkOS** (認証)
- **Cerbos** (権限管理)

## 環境変数

Next.jsアプリケーションに以下の環境変数が必要です：

```env
# Firebase (クライアントサイド)
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# Firebase Admin SDK (サーバーサイドのみ - セキュリティのためNEXT_PUBLIC_プレフィックスは不要)
FIREBASE_SERVICE_ACCOUNT_KEY=  # JSON形式のサービスアカウントキー（文字列として設定）

# Python API
NEXT_PUBLIC_API_URL=http://localhost:8000

# Dify (Server-side only - セキュリティのためNEXT_PUBLIC_プレフィックスは不要)
DIFY_API_KEY=
DIFY_API_URL=https://api.dify.ai/v1

# WorkOS (認証)
WORKOS_API_KEY=          # サーバーサイドのみ（NEXT_PUBLIC_プレフィックスなし）
WORKOS_CLIENT_ID=        # サーバーサイドのみ（NEXT_PUBLIC_プレフィックスなし）
NEXT_PUBLIC_WORKOS_CLIENT_ID=  # クライアントサイドでも使用する場合（オプション）

# Cerbos
NEXT_PUBLIC_CERBOS_API_URL=
```

**重要**: 
- `DIFY_API_KEY`、`WORKOS_API_KEY`、`FIREBASE_SERVICE_ACCOUNT_KEY`は`NEXT_PUBLIC_`プレフィックスなしで設定してください。セキュリティのため、サーバーサイドのみで使用されます。
- `WORKOS_CLIENT_ID`はサーバーサイドで使用されますが、クライアントサイドでも必要な場合は`NEXT_PUBLIC_WORKOS_CLIENT_ID`も設定してください。
- `FIREBASE_SERVICE_ACCOUNT_KEY`は、FirebaseコンソールからダウンロードしたサービスアカウントキーのJSONを文字列として設定してください。

Python APIサーバーには以下の環境変数が必要です：

```env
# Firebase Admin SDK
FIREBASE_SERVICE_ACCOUNT_KEY=

# WorkOS
WORKOS_API_KEY=
WORKOS_CLIENT_ID=

# Dify
DIFY_API_KEY=

# Cerbos
CERBOS_HOST=localhost:3592
```

## セットアップ

### 1. Next.jsアプリケーション

```bash
npm install
npm run dev
```

### 2. 環境変数の設定

v0のサイドバーの**Vars**セクションから以下の環境変数を追加してください：

- `DIFY_API_KEY`: DifyのAPIキー（サーバーサイド専用）
- `DIFY_API_URL`: Dify APIのURL（デフォルト: https://api.dify.ai/v1）

### 3. Python APIサーバー（別途実装）

```bash
cd api
pip install -r requirements.txt
uvicorn main:app --reload
```

### 4. Cerbos

Docker Composeで起動：

```bash
docker-compose up -d cerbos
```

または直接実行：

```bash
docker run --rm --name cerbos \
  -v $(pwd)/cerbos/policies:/policies \
  -p 3592:3592 \
  ghcr.io/cerbos/cerbos:latest
```

## Cerbos権限ポリシー

### 資料（document）

| 役割 | 閲覧 | 編集 | 削除 | 共有 | 条件 |
|------|------|------|------|------|------|
| オーナー | ✓ | ✓ | ✓ | ✓ | なし |
| 管理者 | ✓ | ✓ | ✓ | ✓ | なし |
| メンバー | ✓ | ✓ | ✓ | - | 同じ部署 / 自分がアップロード |
| ゲスト | ✓ | - | - | - | 共有された資料のみ |

### 会話（conversation）

| 役割 | 閲覧 | 編集 | 削除 | 条件 |
|------|------|------|------|------|
| オーナー | ✓ | ✓ | ✓ | なし |
| 管理者 | ✓ | ✓ | ✓ | なし |
| メンバー | ✓ | ✓ | ✓ | 自分の会話 / 同じ部署 |
| ゲスト | ✓ | - | - | 共有された会話のみ |

### チーム（team）

| 役割 | 閲覧 | 編集 | 削除 | 招待 | メンバー管理 |
|------|------|------|------|------|-------------|
| オーナー | ✓ | ✓ | ✓ | ✓ | ✓ |
| 管理者 | ✓ | - | - | ✓ | ✓ |
| メンバー | ✓ | - | - | - | - |
| ゲスト | ✓ | - | - | - | - |

## API設計

### Next.js API Routes (Server-side)

- `POST /api/chat` - Dify APIを介したメッセージ送信（ストリーミング）
- `POST /api/upload` - Dify APIを介したファイルアップロード
- `GET /api/auth/login` - WorkOS認証URLを取得
- `GET /api/auth/callback` - WorkOS認証コールバック処理
- `POST /api/auth/verify` - WorkOSトークン検証
- `GET /api/auth/user` - ユーザー情報取得
- `POST /api/auth/logout` - ログアウト

### Python Backend API

- `POST /auth/verify` - WorkOSトークン検証
- `GET /auth/user` - ユーザー情報取得
- `GET /documents` - 資料一覧取得
- `POST /documents/upload` - 資料アップロード
- `GET /documents/{id}` - 資料詳細取得
- `DELETE /documents/{id}` - 資料削除
- `POST /documents/{id}/share` - 共有設定
- `POST /chat/message` - メッセージ送信（ストリーミング）
- `GET /chat/history` - 会話履歴取得
- `POST /chat/search` - 会話検索
- `POST /teams` - チーム作成
- `GET /teams` - チーム一覧
- `POST /teams/{id}/invite` - メンバー招待
- `PUT /teams/{id}/members/{userId}` - メンバー権限更新
- `POST /permissions/check` - 権限チェック
- `POST /permissions/check-bulk` - 一括権限チェック

## データベース設計（Firestore）

### コレクション構造

```
/teams/{teamId}
  - name: string
  - description: string
  - icon: string
  - createdAt: timestamp
  - createdBy: string

/teams/{teamId}/members/{userId}
  - email: string
  - role: string (owner/admin/member/guest)
  - position: string
  - department: string
  - joinedAt: timestamp

/documents/{documentId}
  - teamId: string
  - name: string
  - type: string
  - size: number
  - storageUrl: string
  - uploadedBy: string
  - uploadedAt: timestamp
  - tags: string[]
  - department: string
  - sharedWith: string[]

/conversations/{conversationId}
  - teamId: string
  - userId: string
  - title: string
  - createdAt: timestamp
  - updatedAt: timestamp
  - documentIds: string[]
  - chatType: 'team' | 'personal'
  - isShared: boolean

/conversations/{conversationId}/messages/{messageId}
  - role: 'user' | 'assistant'
  - content: string
  - timestamp: timestamp
  - rating: number | null
```

## 開発ガイドライン

### UIデザイン
- ダークモード対応（紫からブルーへのグラデーション）
- グロー効果とグラデーションボーダー
- ミニマルで洗練されたデザイン
- ページ遷移を最小化（モーダル、スライドパネル）

### コンポーネント構成
- `components/documents/` - 資料管理関連
- `components/chat/` - AIチャット関連
- `components/teams/` - チーム管理関連
- `components/search/` - 検索関連
- `components/ui/` - 共通UIコンポーネント

### 状態管理
- SWRによるサーバー状態の管理
- ローカル状態はReact Hooks

### セキュリティ
- WorkOSによる認証
- Cerbosによる細かい権限制御
- Firebaseのセキュリティルール
- HTTPS通信
- **APIキーはサーバーサイドのみで管理** (NEXT_PUBLIC_プレフィックスなし)

## ライセンス

MIT
