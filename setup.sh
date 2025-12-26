#!/bin/bash

echo "🚀 スグシル セットアップスクリプト"
echo "=================================="

# カラー定義
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# エラーハンドリング
set -e

error_exit() {
    echo -e "${RED}❌ エラー: $1${NC}" 1>&2
    exit 1
}

success() {
    echo -e "${GREEN}✅ $1${NC}"
}

info() {
    echo -e "${YELLOW}ℹ️  $1${NC}"
}

# 1. 必要なツールの確認
info "必要なツールを確認中..."

command -v node >/dev/null 2>&1 || error_exit "Node.jsがインストールされていません"
command -v python3 >/dev/null 2>&1 || error_exit "Python3がインストールされていません"
command -v docker >/dev/null 2>&1 || error_exit "Dockerがインストールされていません"
command -v psql >/dev/null 2>&1 || error_exit "PostgreSQLがインストールされていません"

success "必要なツールがすべて確認できました"

# 2. Docker Composeでサービスを起動
info "Dockerサービスを起動中..."
docker-compose up -d
success "Dockerサービスが起動しました"

sleep 5  # サービスの起動を待つ

# 3. バックエンドのセットアップ
info "バックエンドをセットアップ中..."

cd backend

# 環境変数ファイルの作成
if [ ! -f .env ]; then
    info ".envファイルを作成中..."
    cp .env.example .env
    success ".envファイルを作成しました（必要に応じて編集してください）"
fi

# Python仮想環境の作成
if [ ! -d "venv" ]; then
    info "Python仮想環境を作成中..."
    python3 -m venv venv
    success "Python仮想環境を作成しました"
fi

# 仮想環境を有効化
source venv/bin/activate

# 依存関係のインストール
info "Python依存関係をインストール中..."
pip install --upgrade pip
pip install -r requirements.txt
success "Python依存関係をインストールしました"

# データベースマイグレーション
info "データベースマイグレーションを実行中..."
if [ ! -d "alembic" ]; then
    alembic init alembic
fi
# マイグレーションファイルが存在する場合のみ実行
if [ -f "alembic/versions/001_create_tables.py" ]; then
    alembic upgrade head
    success "データベースマイグレーションを実行しました"
else
    info "マイグレーションファイルが見つかりません。スキップします。"
fi

# アップロードディレクトリの作成
mkdir -p uploads
mkdir -p chroma_db

cd ..

# 4. フロントエンドのセットアップ
info "フロントエンドをセットアップ中..."

cd frontend

# 環境変数ファイルの作成
if [ ! -f .env.local ]; then
    info ".env.localファイルを作成中..."
    cp .env.local.example .env.local
    success ".env.localファイルを作成しました（必要に応じて編集してください）"
fi

# 依存関係のインストール
info "Node.js依存関係をインストール中..."
npm install
success "Node.js依存関係をインストールしました"

cd ..

# 5. 完了メッセージ
echo ""
echo "=================================="
echo -e "${GREEN}🎉 セットアップが完了しました！${NC}"
echo "=================================="
echo ""
echo "次のコマンドでサーバーを起動できます："
echo ""
echo -e "${YELLOW}バックエンド:${NC}"
echo "  cd backend"
echo "  source venv/bin/activate"
echo "  uvicorn main:app --reload --host 0.0.0.0 --port 8000"
echo ""
echo -e "${YELLOW}フロントエンド:${NC}"
echo "  cd frontend"
echo "  npm run dev"
echo ""
echo "その後、ブラウザで http://localhost:3000 を開いてください"
echo ""
echo -e "${YELLOW}注意:${NC}"
echo "  - backend/.env でWorkOS APIキーを設定してください"
echo "  - backend/.env でOpenAI APIキーを設定してください"
echo "  - PostgreSQL, Redis, Cerbosはdocker-composeで起動済みです"
echo ""

