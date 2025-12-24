import { NextRequest, NextResponse } from "next/server"
import { getStorage } from "firebase-admin/storage"
import { getApps } from "firebase-admin/app"
import { db } from "@/lib/firebase-admin"
import { randomUUID } from "crypto"

// Firebase Admin SDKの初期化（既存のアプリを使用）
function getFirebaseApp() {
  const apps = getApps()
  if (apps.length === 0) {
    throw new Error("Firebase Admin SDK is not initialized. Please check FIREBASE_SERVICE_ACCOUNT_KEY environment variable.")
  }
  return apps[0]
}

// ファイルタイプを判定
function getFileType(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase()
  const typeMap: Record<string, string> = {
    pdf: "pdf",
    doc: "word",
    docx: "word",
    xls: "excel",
    xlsx: "excel",
    ppt: "powerpoint",
    pptx: "powerpoint",
    jpg: "image",
    jpeg: "image",
    png: "image",
    gif: "image",
    csv: "csv",
    txt: "text",
  }
  return typeMap[ext || ""] || "other"
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const files = formData.getAll("files") as File[]
    const teamId = formData.get("teamId") as string
    const userId = formData.get("userId") as string
    const department = (formData.get("department") as string) || "未設定"

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 })
    }

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    // Firebase Admin SDKを初期化
    const app = getFirebaseApp()
    const storage = getStorage(app)
    
    // Storage Bucket名を取得
    // まず環境変数から取得を試みる
    let bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
    
    // 環境変数がない場合、初期化済みのアプリから取得を試みる
    if (!bucketName) {
      // アプリのオプションから取得
      const appOptions = app.options
      if (appOptions.storageBucket) {
        bucketName = appOptions.storageBucket
      } else {
        // サービスアカウントからプロジェクトIDを取得してバケット名を生成
        const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY
        if (!serviceAccountKey) {
          throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY or NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET is not set. Please set one of these environment variables.")
        }
        let serviceAccount
        try {
          const decoded = JSON.parse(serviceAccountKey)
          serviceAccount = typeof decoded === "string" ? JSON.parse(decoded) : decoded
        } catch {
          serviceAccount = JSON.parse(serviceAccountKey)
        }
        bucketName = `${serviceAccount.project_id}.appspot.com`
      }
    }
    
    if (!bucketName) {
      throw new Error("Storage bucket name could not be determined. Please set NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET environment variable.")
    }
    
    console.log("Using storage bucket:", bucketName)
    const bucket = storage.bucket(bucketName)

    const uploadedDocuments = []

    for (const file of files) {
      const fileBuffer = Buffer.from(await file.arrayBuffer())
      const fileType = getFileType(file.name)
      const fileId = randomUUID()
      const fileName = `${fileId}_${file.name}`
      const filePath = `documents/${teamId || "default"}/${fileName}`

      // バケットの存在確認
      const [exists] = await bucket.exists()
      if (!exists) {
        throw new Error(
          `Storage bucket "${bucketName}" does not exist. ` +
          `Please create it in Google Cloud Console: ` +
          `https://console.cloud.google.com/storage/browser?project=okubo-test-481323 ` +
          `or enable Firebase Storage: ` +
          `https://console.firebase.google.com/project/okubo-test-481323/storage`
        )
      }

      // Google Cloud Storageにアップロード
      const fileRef = bucket.file(filePath)
      await fileRef.save(fileBuffer, {
        metadata: {
          contentType: file.type || "application/octet-stream",
          metadata: {
            originalName: file.name,
            uploadedBy: userId,
            teamId: teamId || "default",
          },
        },
      })

      // 公開URLを取得（makePublicが失敗しても続行）
      let publicUrl: string
      try {
        await fileRef.makePublic()
        publicUrl = `https://storage.googleapis.com/${bucket.name}/${filePath}`
      } catch (makePublicError) {
        console.warn("Failed to make file public, using signed URL:", makePublicError)
        // 公開に失敗した場合は、署名付きURLを生成（有効期限: 1年）
        const [signedUrl] = await fileRef.getSignedUrl({
          action: "read",
          expires: Date.now() + 365 * 24 * 60 * 60 * 1000, // 1年
        })
        publicUrl = signedUrl
      }

      // Firestoreにドキュメント情報を保存
      const documentData = {
        teamId: teamId || "default",
        name: file.name,
        type: fileType,
        size: file.size,
        storageUrl: publicUrl,
        uploadedBy: userId,
        uploadedAt: new Date(),
        tags: [],
        department: department,
        sharedWith: [],
      }

      const docRef = await db.collection("documents").add(documentData)

      uploadedDocuments.push({
        id: docRef.id,
        ...documentData,
        uploadedAt: documentData.uploadedAt.toISOString(),
      })
    }

    return NextResponse.json({
      success: true,
      documents: uploadedDocuments,
    })
  } catch (error) {
    console.error("Upload error:", error)
    const errorMessage = error instanceof Error ? error.message : "Unknown error"
    const errorStack = error instanceof Error ? error.stack : undefined
    
    // バケットが存在しない場合のエラーメッセージを改善
    let userFriendlyMessage = errorMessage
    if (errorMessage.includes("does not exist") || errorMessage.includes("notFound")) {
        userFriendlyMessage = 
        "Storageバケットが存在しません。\n" +
        "以下のいずれかの方法でバケットを作成してください：\n\n" +
        "1. Firebase ConsoleでStorageを有効化:\n" +
        "   https://console.firebase.google.com/project/okubo-test-481323/storage\n\n" +
        "2. Google Cloud Consoleでバケットを作成:\n" +
        "   https://console.cloud.google.com/storage/browser?project=okubo-test-481323\n\n" +
        "現在のバケット名: test1211-1211"
    }
    
    // より詳細なエラー情報をログに出力
    console.error("Error details:", {
      message: errorMessage,
      stack: errorStack,
      env: {
        hasServiceAccountKey: !!process.env.FIREBASE_SERVICE_ACCOUNT_KEY,
        hasStorageBucket: !!process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
        storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      },
    })
    
    return NextResponse.json(
      {
        error: "Failed to upload files",
        details: userFriendlyMessage,
        technicalDetails: errorMessage,
      },
      { status: 500 },
    )
  }
}

