import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/firebase-admin"

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const teamId = searchParams.get("teamId")
    const userId = searchParams.get("userId")

    // まず、フィルタなしで全ドキュメントを取得（インデックスエラーを回避）
    let query = db.collection("documents")

    let snapshot
    try {
      snapshot = await query.get()
    } catch (error: any) {
      const errorCode = error?.code
      const errorMessage = error?.message || ""
      
      // NOT_FOUNDエラーの場合（データベースやコレクションが存在しない）、空の配列を返す
      if (errorCode === 5 || errorMessage.includes("NOT_FOUND")) {
        console.log("Documents collection does not exist yet, returning empty array")
        return NextResponse.json({ documents: [] })
      }
      
      // PERMISSION_DENIEDでSERVICE_DISABLEDの場合（APIが有効化されていない、または反映待ち）
      if (errorCode === 7 && (errorMessage.includes("SERVICE_DISABLED") || errorMessage.includes("has not been used"))) {
        console.log("Firestore API is disabled or not yet enabled, returning empty array")
        // APIが有効化されてから反映されるまでの間、空の配列を返す
        return NextResponse.json({ documents: [] })
      }
      
      throw error
    }

    const documents = snapshot.docs.map((doc) => {
      const data = doc.data()
      return {
        id: doc.id,
        ...data,
        uploadedAt: data.uploadedAt?.toDate() || new Date(),
      }
    })

    // メモリ内でフィルタリング（インデックスエラーを回避）
    let filteredDocuments = documents

    // チームIDでフィルタ
    if (teamId) {
      filteredDocuments = filteredDocuments.filter((doc) => doc.teamId === teamId)
    }

    // ユーザーIDでフィルタ（オプション）
    // ユーザーがアップロードしたもの、または共有されているもの、または共有設定がないもの
    if (userId) {
      filteredDocuments = filteredDocuments.filter(
        (doc) =>
          doc.uploadedBy === userId ||
          doc.sharedWith?.includes(userId) ||
          !doc.sharedWith ||
          doc.sharedWith.length === 0,
      )
    }

    // アップロード日時でソート
    filteredDocuments.sort((a, b) => {
      const dateA = a.uploadedAt instanceof Date ? a.uploadedAt.getTime() : new Date(a.uploadedAt).getTime()
      const dateB = b.uploadedAt instanceof Date ? b.uploadedAt.getTime() : new Date(b.uploadedAt).getTime()
      return dateB - dateA // 降順（新しい順）
    })

    return NextResponse.json({ documents: filteredDocuments })
  } catch (error) {
    console.error("Error fetching documents:", error)
    const errorMessage = error instanceof Error ? error.message : "Unknown error"
    const errorCode = (error as any)?.code
    
    // NOT_FOUNDエラーの場合（データベースが存在しない）、空の配列を返す
    if (errorCode === 5 || errorMessage.includes("NOT_FOUND")) {
      console.log("Firestore database or collection does not exist, returning empty array")
      return NextResponse.json({ documents: [] })
    }
    
    // PERMISSION_DENIEDでSERVICE_DISABLEDの場合（APIが有効化されていない、または反映待ち）
    if (errorCode === 7 && (errorMessage.includes("SERVICE_DISABLED") || errorMessage.includes("has not been used"))) {
      console.log("Firestore API is disabled or not yet enabled, returning empty array")
      // APIが有効化されてから反映されるまでの間、空の配列を返す
      return NextResponse.json({ documents: [] })
    }
    
    // Firestore APIが有効になっていない場合のエラーメッセージを改善
    let userFriendlyMessage = errorMessage
    if (errorMessage.includes("PERMISSION_DENIED") && errorMessage.includes("Cloud Firestore API")) {
      userFriendlyMessage = "Firestore APIが有効になっていないか、有効化されてからまだ反映されていません。数分待ってから再度お試しください。"
    } else if (errorCode === 7 || errorMessage.includes("PERMISSION_DENIED")) {
      userFriendlyMessage = "Firestoreへのアクセス権限がありません。サービスアカウントに適切な権限が設定されているか確認してください。"
    }
    
    return NextResponse.json(
      {
        error: "Failed to fetch documents",
        details: userFriendlyMessage,
        technicalDetails: errorMessage,
        errorCode: errorCode,
      },
      { status: 500 },
    )
  }
}

