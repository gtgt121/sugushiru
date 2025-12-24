import { initializeApp, getApps, cert, type App } from "firebase-admin/app"
import { getFirestore, type Firestore } from "firebase-admin/firestore"
import * as path from "path"
import * as fs from "fs"

let app: App
let db: Firestore

// Firebase Admin SDKの初期化
if (!getApps().length) {
  try {
    // 1. 環境変数からFirebase設定を取得（JSON文字列）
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

        const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || `${serviceAccount.project_id}.appspot.com`
        app = initializeApp({
          credential: cert(serviceAccount),
          storageBucket: storageBucket,
        })
        console.log("✓ Firebase Admin initialized from environment variable")
        console.log("✓ Storage bucket:", storageBucket)
      } catch (error) {
        console.error("Failed to parse service account from env:", error)
        throw error
      }
    } else {
      // 2. ファイルパスから読み込み（FIREBASE_SERVICE_ACCOUNT_KEY_PATH）
      const serviceAccountKeyPath = process.env.FIREBASE_SERVICE_ACCOUNT_KEY_PATH
      
      if (serviceAccountKeyPath) {
        try {
          const absolutePath = path.resolve(process.cwd(), serviceAccountKeyPath)
          if (fs.existsSync(absolutePath)) {
            const serviceAccount = JSON.parse(fs.readFileSync(absolutePath, "utf8"))
            const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || `${serviceAccount.project_id}.appspot.com`
            app = initializeApp({
              credential: cert(serviceAccount),
              storageBucket: storageBucket,
            })
            console.log("✓ Firebase Admin initialized from file:", absolutePath)
            console.log("✓ Storage bucket:", storageBucket)
          } else {
            throw new Error(`Firebase service account file not found: ${absolutePath}`)
          }
        } catch (error) {
          console.error("Failed to read service account file:", error)
          throw error
        }
      } else {
        // 3. デフォルトのファイル名から読み込み（開発環境用）
        const defaultPaths = [
          path.join(process.cwd(), "firebase-service-account.json"),
          path.join(process.cwd(), "okubo-test-481323-b3942195b5c8.json"),
        ]
        
        let serviceAccount = null
        let loadedPath = null
        
        for (const defaultPath of defaultPaths) {
          if (fs.existsSync(defaultPath)) {
            serviceAccount = JSON.parse(fs.readFileSync(defaultPath, "utf8"))
            loadedPath = defaultPath
            break
          }
        }
        
        if (serviceAccount) {
          const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || `${serviceAccount.project_id}.appspot.com`
          app = initializeApp({
            credential: cert(serviceAccount),
            storageBucket: storageBucket,
          })
          console.log("✓ Firebase Admin initialized from file:", loadedPath)
          console.log("✓ Storage bucket:", storageBucket)
        } else {
          throw new Error(
            "Firebase service account not found. " +
            "Please set FIREBASE_SERVICE_ACCOUNT_KEY or FIREBASE_SERVICE_ACCOUNT_KEY_PATH environment variable, " +
            "or create firebase-service-account.json or okubo-test-481323-b3942195b5c8.json file.",
          )
        }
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




