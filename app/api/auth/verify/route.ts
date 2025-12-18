import { NextRequest, NextResponse } from "next/server"
import { WorkOS } from "@workos-inc/node"

const workos = new WorkOS(process.env.WORKOS_API_KEY)

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { token } = body

    if (!token) {
      return NextResponse.json({ error: "Token is required" }, { status: 400 })
    }

    if (!process.env.WORKOS_API_KEY) {
      return NextResponse.json({ error: "WorkOS API key not configured" }, { status: 500 })
    }

    // WorkOSでアクセストークンを検証してユーザー情報を取得
    try {
      const user = await workos.userManagement.getUser(token)

      return NextResponse.json({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
      })
    } catch (error) {
      console.error("WorkOS token verification failed:", error)
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }
  } catch (error) {
    console.error("Auth verify error:", error)
    return NextResponse.json(
      {
        error: "Failed to verify token",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

