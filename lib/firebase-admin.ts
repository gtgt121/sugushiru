import { initializeApp, getApps, cert, type App } from "firebase-admin/app"
import { getFirestore, type Firestore } from "firebase-admin/firestore"
import * as path from "path"
import * as fs from "fs"

let app: App
let db: Firestore

// Firebase Admin SDKの初期化
if (!getApps().length) {
  try {
    // 1. 環境変数からFirebase設定を取得
    const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY

    if (serviceAccountKey) {
      try {
        // まず二重エンコードされているかチェック
        let serviceAccount
        try {
          const decoded = JSON.parse(serviceAccountKey)
          if (typeof decoded === "string") {
            serviceAccount = JSON.parse(decoded)
          } else {
            serviceAccount = decoded
          }
        } catch {
          serviceAccount = JSON.parse(serviceAccountKey)
        }

        app = initializeApp({
          credential: cert(serviceAccount),
        })
        console.log("✓ Firebase Admin initialized from environment variable")
      } catch (error) {
        console.error("Failed to parse service account from env:", error)
        throw error
      }
    } else {
      // 2. ファイルから読み込み（開発環境用）
      const serviceAccountPath = path.join(process.cwd(), "firebase-service-account.json")
      
      if (fs.existsSync(serviceAccountPath)) {
        const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"))
        app = initializeApp({
          credential: cert(serviceAccount),
        })
        console.log("✓ Firebase Admin initialized from file")
      } else {
        throw new Error(
          "Firebase service account not found. " +
          "Please set FIREBASE_SERVICE_ACCOUNT_KEY environment variable or " +
          "create firebase-service-account.json file.",
        )
      }
    }
  } catch (error) {
    console.error("Failed to initialize Firebase Admin:", error)
    throw error
  }
} else {
  app = getApps()[0]
}

db = getFirestore(app)

export { db }




