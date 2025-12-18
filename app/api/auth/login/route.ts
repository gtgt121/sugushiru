import { NextRequest, NextResponse } from "next/server"
import { WorkOS } from "@workos-inc/node"

const workos = new WorkOS(process.env.WORKOS_API_KEY)

export async function GET(request: NextRequest) {
  try {
    if (!process.env.WORKOS_CLIENT_ID && !process.env.NEXT_PUBLIC_WORKOS_CLIENT_ID) {
      return NextResponse.json({ error: "WorkOS Client ID not configured" }, { status: 500 })
    }

    const clientId = process.env.WORKOS_CLIENT_ID || process.env.NEXT_PUBLIC_WORKOS_CLIENT_ID || ""
    const redirectUri = new URL("/api/auth/callback", request.url).toString()

    console.log("WorkOS login - clientId:", clientId?.substring(0, 10) + "...")
    console.log("WorkOS login - redirectUri:", redirectUri)

    // WorkOS SDKを使用して認証URLを生成
    // provider: "authkit" を指定してWorkOS AuthKitを使用
    const authorizationUrl = workos.userManagement.getAuthorizationUrl({
      clientId,
      redirectUri,
      responseType: "code",
      provider: "authkit",
    })

    console.log("WorkOS login - Full authorizationUrl:", authorizationUrl)

    return NextResponse.json({ url: authorizationUrl })
  } catch (error) {
    console.error("Auth login error:", error)
    return NextResponse.json(
      {
        error: "Failed to generate login URL",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

