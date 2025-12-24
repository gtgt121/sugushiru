#!/bin/bash

# Firebase Hosting用のビルドスクリプト
# API Routesを一時的にリネームしてビルド

set -e

API_DIR="app/api"
API_BACKUP_DIR=".api-backup-temp"

echo "🔨 Firebase Hosting用のビルドを開始..."

# API Routesディレクトリをappディレクトリの外にバックアップ
if [ -d "$API_DIR" ]; then
  echo "📦 API Routesを一時的にバックアップ..."
  mv "$API_DIR" "$API_BACKUP_DIR"
fi

# ビルド実行
echo "🏗️  Next.jsをビルド中..."
FIREBASE_DEPLOY=true npm run build

# バックアップから復元
if [ -d "$API_BACKUP_DIR" ]; then
  echo "♻️  API Routesを復元..."
  mv "$API_BACKUP_DIR" "$API_DIR"
fi

echo "✅ ビルド完了！"

