# スグシル - Docker起動スクリプト (PowerShell版)

Write-Host "🐳 スグシル - Docker起動スクリプト" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

# エラーハンドリング
$ErrorActionPreference = "Stop"

function Write-Success {
    param([string]$Message)
    Write-Host "✅ $Message" -ForegroundColor Green
}

function Write-Info {
    param([string]$Message)
    Write-Host "ℹ️  $Message" -ForegroundColor Yellow
}

function Write-Error {
    param([string]$Message)
    Write-Host "❌ エラー: $Message" -ForegroundColor Red
}

# ディレクトリの確認
if (-not (Test-Path "docker-compose.yml")) {
    Write-Error "docker-compose.ymlが見つかりません"
    exit 1
}

# Dockerの確認
try {
    docker --version | Out-Null
} catch {
    Write-Error "Dockerがインストールされていません"
    exit 1
}

# Docker Composeコマンドの確認
$dockerComposeCmd = "docker compose"
try {
    docker compose version | Out-Null
    Write-Info "Docker Composeコマンド: docker compose"
} catch {
    try {
        docker-compose --version | Out-Null
        $dockerComposeCmd = "docker-compose"
        Write-Info "Docker Composeコマンド: docker-compose"
    } catch {
        Write-Error "Docker Composeがインストールされていません"
        exit 1
    }
}

# 既存のコンテナを停止・削除
Write-Info "既存のコンテナを停止中..."
Invoke-Expression "$dockerComposeCmd down" 2>$null

# イメージをビルド
Write-Info "Dockerイメージをビルド中..."
Invoke-Expression "$dockerComposeCmd build"

if ($LASTEXITCODE -ne 0) {
    Write-Error "イメージのビルドに失敗しました"
    exit 1
}

# コンテナを起動
Write-Info "コンテナを起動中..."
Invoke-Expression "$dockerComposeCmd up -d"

if ($LASTEXITCODE -ne 0) {
    Write-Error "コンテナの起動に失敗しました"
    exit 1
}

# ヘルスチェック待機
Write-Info "サービスが起動するまで待機中..."
Start-Sleep -Seconds 10

# 結果表示
Write-Host ""
Write-Host "==================================" -ForegroundColor Cyan
Write-Success "🎉 すべてのサービスが起動しました！"
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "アクセスURL:" -ForegroundColor White
Write-Host "  - フロントエンド: http://localhost:3000" -ForegroundColor Green
Write-Host "  - バックエンドAPI: http://localhost:8000" -ForegroundColor Green
Write-Host "  - API ドキュメント: http://localhost:8000/docs" -ForegroundColor Green
Write-Host "  - MinIO Console: http://localhost:9001" -ForegroundColor Green
Write-Host ""
Write-Host "ログを確認するには:" -ForegroundColor White
Write-Host "  $dockerComposeCmd logs -f" -ForegroundColor Cyan
Write-Host ""
Write-Host "特定のサービスのログ:" -ForegroundColor White
Write-Host "  $dockerComposeCmd logs -f backend" -ForegroundColor Cyan
Write-Host "  $dockerComposeCmd logs -f frontend" -ForegroundColor Cyan
Write-Host ""
Write-Host "コンテナを停止するには:" -ForegroundColor White
Write-Host "  $dockerComposeCmd down" -ForegroundColor Cyan
Write-Host ""
Write-Host "コンテナの状態を確認:" -ForegroundColor White
Write-Host "  $dockerComposeCmd ps" -ForegroundColor Cyan
Write-Host ""

# ログを表示するか確認
$showLogs = Read-Host "バックエンドのログを表示しますか？ (y/n)"
if ($showLogs -eq "y" -or $showLogs -eq "Y") {
    Write-Info "バックエンドのログを表示します（Ctrl+Cで終了）..."
    Invoke-Expression "$dockerComposeCmd logs -f backend"
}

