# スグシル - AIドキュメント共有プラットフォーム

NotebookLM風のリアルタイムAI搭載ドキュメント共有・チーム協業プラットフォーム

## 🌟 主な機能

- 🤖 **リアルタイムAIチャット**: SSEを使用したストリーミングAI応答
- 📁 **資料共有**: PDF、Excel、Word、画像など様々なファイル形式に対応
- 👥 **チーム管理**: チーム作成、メンバー招待、権限管理
- 🔐 **WorkOS認証**: エンタープライズグレードの認証
- 🛡️ **Cerbos権限管理**: 役職・部署ベースのきめ細かい権限制御
- ⚡ **高速レスポンス**: SSEによるリアルタイム更新
- 🎨 **モダンUI**: NotebookLMインスパイアのクリーンなデザイン

## 🏗️ アーキテクチャ

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Next.js   │────▶│   FastAPI   │────▶│ PostgreSQL  │
│  Frontend   │     │   Backend   │     │  Database   │
└─────────────┘     └─────────────┘     └─────────────┘
       │                    │                    
       │                    ├────────────────────┐
       │                    │                    │
       ▼                    ▼                    ▼
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   WorkOS    │     │   Cerbos    │     │    MinIO    │
│    Auth     │     │   Authz     │     │   Storage   │
└─────────────┘     └─────────────┘     └─────────────┘
```

## 📋 必要要件

- Node.js 18+
- Python 3.11+
- Docker & Docker Compose
- PostgreSQL 16
- WorkOS アカウント
- OpenAI または Anthropic APIキー（オプション）

## 🚀 セットアップ

### 1. リポジトリをクローン

```bash
git clone <repository-url>
cd sugushiru1225
```

### 2. 環境変数の設定

#### フロントエンド (.env.local)

```bash
cd frontend
cp .env.local.example .env.local
```

`.env.local`を編集:
```env
WORKOS_API_KEY=sk_test_a2V5XzAxS0EwOE1UNkJEVEhFNVlaUU5SQU5HSFdaLGxGbUR5eEV3cUpJZ0NDNW8zaFpMTU9HZzY
WORKOS_CLIENT_ID=client_01KA08MTV963KMER9V1G9VDTAF
WORKOS_REDIRECT_URI=http://localhost:3000/api/auth/callback
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:8000
```

#### バックエンド (.env)

```bash
cd ../backend
cp .env.example .env
```

`.env`を編集してOpenAI/AnthropicのAPIキーを追加。

### 3. Docker Composeで起動

```bash
# プロジェクトルートで実行
docker-compose up -d
```

これにより以下のサービスが起動します:
- PostgreSQL (port 5432)
- MinIO (port 9000, 9001)
- Cerbos (port 3592, 3593)
- Backend API (port 8000)

### 4. フロントエンドの起動

```bash
cd frontend
npm install
npm run dev
```

フロントエンドは http://localhost:3000 で起動します。

## 🔐 WorkOS 設定

### Redirect URI

WorkOSダッシュボードで以下のRedirect URIを設定してください:

**開発環境**: `http://localhost:3000/api/auth/callback`
**本番環境**: `https://yourdomain.com/api/auth/callback`

### 認証情報

提供されたWorkOS認証情報:
- API Key: `sk_test_a2V5XzAxS0EwOE1UNkJEVEhFNVlaUU5SQU5HSFdaLGxGbUR5eEV3cUpJZ0NDNW8zaFpMTU9HZzY`
- Client ID: `client_01KA08MTV963KMER9V1G9VDTAF`

## 📱 使用方法

### 1. ログイン
- http://localhost:3000 にアクセス
- 「ログイン / サインアップ」をクリック
- WorkOS認証フローに従ってログイン

### 2. チーム作成
- サイドバーの「チーム管理」を選択
- 「新規作成」ボタンをクリック
- チーム名と説明を入力

### 3. 資料アップロード
- 「資料一覧」を選択
- ファイルをドラッグ&ドロップ、またはクリックして選択
- 対応形式: PDF, Word, Excel, 画像など

### 4. AIチャット
- 「AIチャット」を選択
- 「新しい会話」をクリック
- アップロードした資料について質問
- リアルタイムでAIの回答がストリーミング表示

## 🛠️ 技術スタック

### フロントエンド
- **Next.js 15**: React フレームワーク
- **TypeScript**: 型安全性
- **Tailwind CSS**: スタイリング
- **Zustand**: 状態管理
- **Framer Motion**: アニメーション
- **Lucide React**: アイコン

### バックエンド
- **FastAPI**: Python Webフレームワーク
- **SQLAlchemy**: ORM
- **PostgreSQL**: データベース
- **SSE**: Server-Sent Events
- **WorkOS**: 認証
- **Cerbos**: 権限管理
- **MinIO**: S3互換ストレージ
- **OpenAI/Anthropic**: AI API

## 📂 プロジェクト構造

```
sugushiru1225/
├── frontend/
│   ├── src/
│   │   ├── app/              # Next.js App Router
│   │   ├── components/       # Reactコンポーネント
│   │   ├── store/           # Zustand stores
│   │   └── lib/             # ユーティリティ
│   ├── package.json
│   └── tsconfig.json
├── backend/
│   ├── app/
│   │   ├── services/        # ビジネスロジック
│   │   ├── models.py        # データベースモデル
│   │   ├── main.py          # FastAPIアプリ
│   │   └── config.py        # 設定
│   ├── requirements.txt
│   └── Dockerfile
├── cerbos/
│   ├── policies/            # Cerbosポリシー
│   └── config.yaml
├── docker-compose.yml
└── README.md
```

## 🔒 権限管理

Cerbosによる権限管理:

### 役職 (Roles)
- **owner**: フル権限
- **admin**: 管理権限（削除以外）
- **member**: 読み書き権限
- **viewer**: 読み取り専用

### 部署ベースアクセス
同じ部署のメンバーは自動的に特定のリソースにアクセス可能

## 🚀 本番環境デプロイ

### フロントエンド (Vercel推奨)

```bash
cd frontend
npm run build
```

環境変数を設定してVercelにデプロイ。

### バックエンド (Docker)

```bash
cd backend
docker build -t sugushiru-backend .
docker run -p 8000:8000 --env-file .env sugushiru-backend
```

### データベース

PostgreSQLをAWS RDS、Google Cloud SQL、または Supabase でホスト。

### ストレージ

AWS S3、Google Cloud Storage、またはMinIOを使用。

## 🔧 開発

### バックエンドの手動起動

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### データベースマイグレーション

```bash
cd backend
alembic revision --autogenerate -m "description"
alembic upgrade head
```

## 🐛 トラブルシューティング

### ポートが使用中
```bash
# ポートを確認
lsof -i :3000
lsof -i :8000

# プロセスを終了
kill -9 <PID>
```

### Docker コンテナのリセット
```bash
docker-compose down -v
docker-compose up -d
```

### データベース接続エラー
- PostgreSQLコンテナが起動していることを確認
- DATABASE_URLが正しいことを確認

## 📝 ライセンス

MIT License

## 🤝 貢献

プルリクエスト歓迎！

## 📧 サポート

問題が発生した場合は、GitHubのIssuesでお知らせください。

---

**スグシル** - すぐに知る、すぐに使える AIドキュメント共有プラットフォーム

