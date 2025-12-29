# クイックスタートガイド

## 前提条件

- Node.js 18以上
- Python 3.11以上
- Docker & Docker Compose
- PostgreSQL 14以上

## セットアップ（初回のみ）

### 自動セットアップ

```bash
./setup.sh
```

このスクリプトは以下を自動で行います：
- Dockerサービス（PostgreSQL, Redis, Cerbos）の起動
- バックエンドの依存関係インストール
- フロントエンドの依存関係インストール
- データベースマイグレーション

### 手動セットアップ

#### 1. Dockerサービスの起動

```bash
docker-compose up -d
```

#### 2. バックエンドのセットアップ

```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# .envファイルを編集して必要な環境変数を設定
alembic upgrade head
cd ..
```

#### 3. フロントエンドのセットアップ

```bash
cd frontend
npm install
cp .env.local.example .env.local
# .env.localファイルを必要に応じて編集
cd ..
```

## 起動方法

### バックエンド

```bash
cd backend
./start.sh  # Windows: start.bat
```

または

```bash
cd backend
source venv/bin/activate  # Windows: venv\Scripts\activate
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

バックエンドは http://localhost:8000 で起動します。
API ドキュメント: http://localhost:8000/docs

### フロントエンド

別のターミナルで：

```bash
cd frontend
./start.sh  # Windows: start.bat
```

または

```bash
cd frontend
npm run dev
```

フロントエンドは http://localhost:3000 で起動します。

## 環境変数の設定

### バックエンド (.env)

```env
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/sugushiru
REDIS_URL=redis://localhost:6379/0
WORKOS_API_KEY=sk_test_a2V5XzAxS0EwOE1UNkJEVEhFNVlaUU5SQU5HSFdaLGxGbUR5eEV3cUpJZ0NDNW8zaFpMTU9HZzY
WORKOS_CLIENT_ID=client_01KA08MTV963KMER9V1G9VDTAF
WORKOS_REDIRECT_URI=http://localhost:3000/auth/callback
CERBOS_HOST=localhost:3592
OPENAI_API_KEY=your_openai_api_key_here
JWT_SECRET=your-secret-key-change-this-in-production
```

### フロントエンド (.env.local)

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WORKOS_CLIENT_ID=client_01KA08MTV963KMER9V1G9VDTAF
```

## トラブルシューティング

### ポートが使用中

- バックエンド: 8000番ポートが使用されている場合は、`uvicorn`コマンドの`--port`オプションで別のポートを指定
- フロントエンド: 3000番ポートが使用されている場合は自動的に別のポートが提案されます

### データベース接続エラー

```bash
docker-compose ps  # サービスの状態を確認
docker-compose logs postgres  # ログを確認
```

### WorkOS認証エラー

- `WORKOS_API_KEY`と`WORKOS_CLIENT_ID`が正しく設定されているか確認
- WorkOSダッシュボードでリダイレクトURIが正しく設定されているか確認

### OpenAI APIエラー

- `OPENAI_API_KEY`が正しく設定されているか確認
- APIキーに十分なクレジットがあるか確認

## 開発のヒント

### ホットリロード

- バックエンド: `--reload`オプションでファイル変更時に自動リロード
- フロントエンド: Next.jsの開発モードで自動リロード

### API ドキュメント

FastAPIの自動生成ドキュメント: http://localhost:8000/docs

### ログの確認

```bash
# Dockerサービスのログ
docker-compose logs -f

# 特定のサービスのログ
docker-compose logs -f postgres
docker-compose logs -f redis
docker-compose logs -f cerbos
```

## 本番環境へのデプロイ

本番環境では以下を変更してください：

1. 環境変数の更新
   - `JWT_SECRET`: 強力なランダム文字列に変更
   - `DATABASE_URL`: 本番データベースのURLに変更
   - その他のシークレットキー

2. CORS設定の更新
   - `CORS_ORIGINS`: 本番ドメインに変更

3. Next.jsのビルド
   ```bash
   cd frontend
   npm run build
   npm start
   ```

4. Uvicornの本番設定
   ```bash
   uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4
   ```

