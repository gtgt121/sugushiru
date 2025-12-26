# スグシル - プロジェクト構造

```
sugushiru1225/
│
├── README.md                    # プロジェクト全体の説明
├── QUICKSTART.md               # クイックスタートガイド
├── setup.sh                    # 自動セットアップスクリプト
├── docker-compose.yml          # Docker設定
│
├── backend/                    # FastAPIバックエンド
│   ├── README.md
│   ├── start.sh               # 起動スクリプト (Unix/Mac)
│   ├── start.bat              # 起動スクリプト (Windows)
│   ├── requirements.txt       # Python依存関係
│   ├── .env.example           # 環境変数サンプル
│   ├── .gitignore
│   ├── main.py                # エントリーポイント
│   │
│   ├── app/                   # アプリケーションコード
│   │   ├── __init__.py
│   │   ├── config.py          # 設定管理
│   │   ├── database.py        # DB接続
│   │   ├── models.py          # SQLAlchemyモデル
│   │   ├── auth.py            # WorkOS認証
│   │   ├── cerbos_client.py   # Cerbos権限管理
│   │   ├── vector_store.py    # RAG/ベクトルストア
│   │   ├── ai_service.py      # OpenAI統合
│   │   │
│   │   └── routers/           # APIエンドポイント
│   │       ├── auth.py        # 認証API
│   │       ├── files.py       # ファイル管理API
│   │       ├── teams.py       # チーム管理API
│   │       └── chats.py       # チャットAPI
│   │
│   ├── alembic/               # データベースマイグレーション
│   │   └── versions/
│   │       └── 001_create_tables.py
│   │
│   └── cerbos/                # Cerbos権限ポリシー
│       ├── .cerbos.yaml
│       └── policies/
│           └── policy.yaml
│
└── frontend/                  # Next.jsフロントエンド
    ├── README.md
    ├── start.sh               # 起動スクリプト (Unix/Mac)
    ├── start.bat              # 起動スクリプト (Windows)
    ├── package.json           # Node.js依存関係
    ├── .env.local.example     # 環境変数サンプル
    ├── .gitignore
    ├── next.config.js         # Next.js設定
    ├── tsconfig.json          # TypeScript設定
    ├── tailwind.config.ts     # Tailwind CSS設定
    │
    └── src/
        ├── app/               # Next.js App Router
        │   ├── layout.tsx     # ルートレイアウト
        │   ├── page.tsx       # メインダッシュボード
        │   ├── globals.css    # グローバルスタイル
        │   ├── login/
        │   │   └── page.tsx   # ログインページ
        │   └── auth/
        │       └── callback/
        │           └── page.tsx   # 認証コールバック
        │
        ├── components/        # Reactコンポーネント
        │   ├── Sidebar.tsx    # サイドバー
        │   ├── FilePanel.tsx  # ファイルパネル
        │   ├── ChatPanel.tsx  # チャットパネル
        │   └── TeamPanel.tsx  # チームパネル
        │
        ├── store/             # Zustand状態管理
        │   ├── authStore.ts   # 認証状態
        │   ├── teamStore.ts   # チーム状態
        │   ├── fileStore.ts   # ファイル状態
        │   └── chatStore.ts   # チャット状態
        │
        └── lib/               # ユーティリティ
            └── api.ts         # APIクライアント
```

## 主要ディレクトリの説明

### `/backend`
FastAPIベースのRESTful APIサーバー。ファイル管理、チーム管理、AIチャット、認証・認可を提供。

- **app/routers/**: APIエンドポイント定義
- **app/models.py**: データベーススキーマ定義
- **app/auth.py**: WorkOSを使用したSSO認証
- **app/cerbos_client.py**: 役職・部署ベースの権限管理
- **app/vector_store.py**: ChromaDBを使用したRAG実装
- **app/ai_service.py**: OpenAI GPT-4によるチャット機能

### `/frontend`
Next.js 16 + TypeScriptによる1ページ完結型SPA。

- **app/**: Next.js App Routerによるページ定義
- **components/**: 再利用可能なUIコンポーネント
- **store/**: Zustandによるグローバル状態管理
- **lib/api.ts**: Axiosベースのバックエンド通信

### `/backend/cerbos`
Cerbosポリシー定義。役職（owner, admin, manager, member, viewer）と部署による細かい権限制御。

## データフロー

```
ユーザー
  ↓
Next.jsフロントエンド (localhost:3000)
  ↓ HTTP/SSE
FastAPI バックエンド (localhost:8000)
  ↓
├─ PostgreSQL (localhost:5432) - データ永続化
├─ Redis (localhost:6379) - キャッシュ/セッション
├─ Cerbos (localhost:3592) - 権限チェック
├─ ChromaDB - ベクトル検索
└─ OpenAI API - AIチャット
```

## 技術スタック

### バックエンド
- FastAPI - 高速API
- SQLAlchemy - ORM
- PostgreSQL - RDBMS
- Redis - キャッシュ
- WorkOS - SSO認証
- Cerbos - 権限管理
- LangChain + ChromaDB - RAG
- OpenAI GPT-4 - AI

### フロントエンド
- Next.js 16 - Reactフレームワーク
- TypeScript - 型安全性
- Tailwind CSS - スタイリング
- Zustand - 状態管理
- Axios - HTTP通信
- React Dropzone - ファイルアップロード
- React Markdown - Markdown表示

## 特徴

1. **1ページ完結型UI**: ページ遷移を最小限に
2. **リアルタイム更新**: SSEによる自動同期
3. **RAG対応AIチャット**: 資料を理解して回答
4. **細かい権限管理**: 役職と部署でアクセス制御
5. **スピード重視**: 非同期処理とストリーミング

