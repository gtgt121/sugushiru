#!/bin/bash

echo "🐳 スグシル - Docker起動スクリプト"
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

# ディレクトリの確認
if [ ! -f "docker-compose.yml" ]; then
    error_exit "docker-compose.ymlが見つかりません"
fi

# .envファイルの確認
if [ ! -f ".env" ]; then
    info ".envファイルが見つかりません。.env.exampleから作成します..."
    if [ -f ".env.example" ]; then
        cp .env.example .env
        success ".envファイルを作成しました"
        info "⚠️  .envファイルを編集して、OPENAI_API_KEYなどを設定してください"
    else
        info ".env.exampleも見つかりません。デフォルト値で起動します。"
    fi
fi

# Dockerの確認
if ! command -v docker &> /dev/null; then
    error_exit "Dockerがインストールされていません"
fi

if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    error_exit "Docker Composeがインストールされていません"
fi

# Docker Composeコマンドの確認
if docker compose version &> /dev/null; then
    DOCKER_COMPOSE_CMD="docker compose"
else
    DOCKER_COMPOSE_CMD="docker-compose"
fi

info "Docker Composeコマンド: $DOCKER_COMPOSE_CMD"

# 既存のコンテナを停止・削除
info "既存のコンテナを停止中..."
$DOCKER_COMPOSE_CMD down 2>/dev/null || true

# イメージをビルド
info "Dockerイメージをビルド中..."
$DOCKER_COMPOSE_CMD build

# コンテナを起動
info "コンテナを起動中..."
$DOCKER_COMPOSE_CMD up -d

# ヘルスチェック待機
info "サービスが起動するまで待機中..."
sleep 10

# ログ表示
echo ""
echo "=================================="
success "🎉 すべてのサービスが起動しました！"
echo "=================================="
echo ""
echo "アクセスURL:"
echo "  - フロントエンド: http://localhost:3000"
echo "  - バックエンドAPI: http://localhost:8000"
echo "  - API ドキュメント: http://localhost:8000/docs"
echo ""
echo "ログを確認するには:"
echo "  $DOCKER_COMPOSE_CMD logs -f"
echo ""
echo "特定のサービスのログ:"
echo "  $DOCKER_COMPOSE_CMD logs -f backend"
echo "  $DOCKER_COMPOSE_CMD logs -f frontend"
echo ""
echo "コンテナを停止するには:"
echo "  $DOCKER_COMPOSE_CMD down"
echo ""
echo "コンテナの状態を確認:"
echo "  $DOCKER_COMPOSE_CMD ps"
echo ""

# ログを表示
info "バックエンドのログを表示します（Ctrl+Cで終了）..."
$DOCKER_COMPOSE_CMD logs -f backend

