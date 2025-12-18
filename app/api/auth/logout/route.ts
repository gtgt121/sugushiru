import { NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    // ログアウト処理
    // クライアント側でトークンを削除するため、ここでは成功レスポンスを返す
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Auth logout error:", error)
    return NextResponse.json(
      {
        error: "Failed to logout",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}




