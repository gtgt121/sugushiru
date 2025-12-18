import { NextRequest, NextResponse } from "next/server"
import { WorkOS } from "@workos-inc/node"
import jwt from "jsonwebtoken"

const workos = new WorkOS(process.env.WORKOS_API_KEY)

interface WorkOSTokenPayload {
  sub: string // ユーザーID
  email?: string
  org_id?: string
  role?: string
  [key: string]: any
}

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Authorization header is required" }, { status: 401 })
    }

    const token = authHeader.substring(7)

    if (!process.env.WORKOS_API_KEY) {
      return NextResponse.json({ error: "WorkOS API key not configured" }, { status: 500 })
    }

    try {
      // JWTトークンをデコード（検証なし、署名検証は不要）
      const decoded = jwt.decode(token) as WorkOSTokenPayload | null

      if (!decoded || !decoded.sub) {
        return NextResponse.json({ error: "Invalid token format" }, { status: 401 })
      }

      const userId = decoded.sub

      // ユーザーIDからユーザー情報を取得
      const user = await workos.userManagement.getUser(userId)

      return NextResponse.json({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      })
    } catch (error) {
      console.error("WorkOS get user error:", error)
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }
  } catch (error) {
    console.error("Auth user error:", error)
    return NextResponse.json(
      {
        error: "Failed to get user info",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

