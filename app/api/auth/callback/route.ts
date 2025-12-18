import { NextRequest, NextResponse } from "next/server"
import { WorkOS } from "@workos-inc/node"
import { db } from "@/lib/firebase-admin"

const workos = new WorkOS(process.env.WORKOS_API_KEY)

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const code = searchParams.get("code")

    if (!code) {
      return NextResponse.redirect(new URL("/?error=no_code", request.url))
    }

    if (!process.env.WORKOS_API_KEY || !process.env.WORKOS_CLIENT_ID) {
      return NextResponse.redirect(new URL("/?error=config_error", request.url))
    }

    try {
      const clientId = process.env.WORKOS_CLIENT_ID || process.env.NEXT_PUBLIC_WORKOS_CLIENT_ID || ""
      const redirectUri = new URL("/api/auth/callback", request.url).toString()

      console.log("WorkOS callback - code:", code?.substring(0, 10) + "...")
      console.log("WorkOS callback - clientId:", clientId?.substring(0, 10) + "...")
      console.log("WorkOS callback - redirectUri:", redirectUri)

      // 認証コードをアクセストークンに交換
      const { accessToken, user } = await workos.userManagement.authenticateWithCode({
        code,
        clientId,
        redirectUri,
      })

      console.log("WorkOS callback - success, user:", user?.id)

      // ユーザーがアカウントを作成した場合、pending状態のメンバーシップを有効化
      if (user?.email) {
        try {
          const normalizedEmail = user.email.toLowerCase()
          
          // すべてのチームのメンバーコレクションから、このメールアドレスでpending状態のメンバーを検索
          const teamsSnapshot = await db.collection("teams").get()
          
          for (const teamDoc of teamsSnapshot.docs) {
            const membersSnapshot = await db
              .collection("teams")
              .doc(teamDoc.id)
              .collection("members")
              .where("email", "==", normalizedEmail)
              .where("status", "==", "pending")
              .get()

            // pending状態のメンバーを有効化
            for (const memberDoc of membersSnapshot.docs) {
              const memberData = memberDoc.data()
              const newMemberId = user.id // WorkOSのユーザーIDに変更
              
              // 既に同じユーザーIDのメンバーが存在するかチェック
              const existingMember = await db
                .collection("teams")
                .doc(teamDoc.id)
                .collection("members")
                .doc(newMemberId)
                .get()

              if (!existingMember.exists) {
                // 新しいメンバーIDでメンバーを作成
                await db
                  .collection("teams")
                  .doc(teamDoc.id)
                  .collection("members")
                  .doc(newMemberId)
                  .set({
                    userId: user.id,
                    email: normalizedEmail,
                    name: user.firstName && user.lastName 
                      ? `${user.firstName} ${user.lastName}` 
                      : user.email?.split("@")[0] || user.id,
                    role: memberData.role || "member",
                    position: memberData.position || "",
                    department: memberData.department || "",
                    status: "active",
                    joinedAt: memberData.joinedAt || new Date(),
                    invitedAt: memberData.invitedAt || new Date(),
                  })

                // 古いpendingメンバーを削除
                await memberDoc.ref.delete()
                
                console.log(`Activated pending membership for user ${user.id} in team ${teamDoc.id}`)
              } else {
                // 既に存在する場合は、pendingメンバーを削除するだけ
                await memberDoc.ref.delete()
              }
            }
          }
        } catch (error) {
          // エラーが発生しても認証フローは続行
          console.error("Failed to activate pending memberships:", error)
        }
      }

      // トークンをクエリパラメータとして渡してリダイレクト
      // 本番環境では、より安全な方法（HTTP-only cookieなど）を使用することを推奨
      const redirectUrl = new URL("/", request.url)
      redirectUrl.searchParams.set("token", accessToken)
      redirectUrl.searchParams.set("user_id", user.id)

      return NextResponse.redirect(redirectUrl)
    } catch (error) {
      console.error("WorkOS callback error:", error)
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      console.error("WorkOS callback error details:", {
        message: errorMessage,
        stack: error instanceof Error ? error.stack : undefined,
      })
      const errorUrl = new URL("/?error=auth_failed", request.url)
      errorUrl.searchParams.set("details", encodeURIComponent(errorMessage))
      return NextResponse.redirect(errorUrl)
    }
  } catch (error) {
    console.error("Auth callback error:", error)
    return NextResponse.redirect(new URL("/?error=server_error", request.url))
  }
}

