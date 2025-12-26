import firebase_admin
from firebase_admin import credentials, firestore, auth
import os
from pathlib import Path

# Firebase Admin SDKの初期化
def initialize_firebase():
    """Initialize Firebase Admin SDK"""
    if not firebase_admin._apps:
        # Firebase認証情報のパス - Docker環境を考慮
        cred_path = os.getenv('GOOGLE_APPLICATION_CREDENTIALS', 
                             '/app/sugushiru-48277-firebase-adminsdk-fbsvc-d0be314cc6.json')
        
        if os.path.exists(cred_path):
            cred = credentials.Certificate(cred_path)
            firebase_admin.initialize_app(cred)
            print(f"Firebase initialized successfully from {cred_path}")
        else:
            print(f"Firebase credentials not found at {cred_path}")
            raise FileNotFoundError(f"Firebase credentials file not found: {cred_path}")

# Firestoreクライアントの取得
def get_firestore_db():
    """Get Firestore database client"""
    return firestore.client()

# Firebase Authクライアント
def get_auth():
    """Get Firebase Auth client"""
    return auth

