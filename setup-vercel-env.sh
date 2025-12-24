#!/bin/bash
# Vercel環境変数設定スクリプト

echo "Vercel環境変数を設定します..."
echo ""

# Firebaseサービスアカウントキーを1行のJSON文字列として取得
FIREBASE_KEY=$(cat sugushiru-48277-firebase-adminsdk-fbsvc-d0be314cc6.json | jq -c .)

echo "以下の環境変数を設定してください:"
echo ""
echo "1. WORKOS_API_KEY"
echo "2. WORKOS_CLIENT_ID"
echo "3. NEXT_PUBLIC_WORKOS_CLIENT_ID"
echo "4. FIREBASE_SERVICE_ACCOUNT_KEY (自動設定可能)"
echo "5. NEXT_PUBLIC_FIREBASE_PROJECT_ID: sugushiru-48277"
echo "6. DIFY_API_KEY"
echo "7. DIFY_API_URL (オプション)"
echo ""

read -p "Firebaseサービスアカウントキーを自動設定しますか? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "FIREBASE_SERVICE_ACCOUNT_KEYを設定中..."
    echo "$FIREBASE_KEY" | vercel env add FIREBASE_SERVICE_ACCOUNT_KEY production
    echo "$FIREBASE_KEY" | vercel env add FIREBASE_SERVICE_ACCOUNT_KEY preview
    echo "$FIREBASE_KEY" | vercel env add FIREBASE_SERVICE_ACCOUNT_KEY development
    echo "✓ Firebaseサービスアカウントキーを設定しました"
fi

read -p "NEXT_PUBLIC_FIREBASE_PROJECT_IDを自動設定しますか? (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "sugushiru-48277" | vercel env add NEXT_PUBLIC_FIREBASE_PROJECT_ID production
    echo "sugushiru-48277" | vercel env add NEXT_PUBLIC_FIREBASE_PROJECT_ID preview
    echo "sugushiru-48277" | vercel env add NEXT_PUBLIC_FIREBASE_PROJECT_ID development
    echo "✓ NEXT_PUBLIC_FIREBASE_PROJECT_IDを設定しました"
fi

echo ""
echo "残りの環境変数は手動で設定してください:"
echo "  vercel env add WORKOS_API_KEY production"
echo "  vercel env add WORKOS_CLIENT_ID production"
echo "  vercel env add NEXT_PUBLIC_WORKOS_CLIENT_ID production"
echo "  vercel env add DIFY_API_KEY production"
echo "  vercel env add DIFY_API_URL production"
echo ""
echo "環境変数を設定した後、以下で再デプロイしてください:"
echo "  vercel --prod"





