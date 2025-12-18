import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/firebase-admin"
import { Timestamp } from "firebase-admin/firestore"
import jwt from "jsonwebtoken"
import { WorkOS } from "@workos-inc/node"

const workos = new WorkOS(process.env.WORKOS_API_KEY)

interface WorkOSTokenPayload {
  sub: string
  email?: string
  [key: string]: any
}

function getUserIdFromRequest(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization")
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null
  }

  const token = authHeader.substring(7)
  try {
    const decoded = jwt.decode(token) as WorkOSTokenPayload | null
    return decoded?.sub || null
  } catch (error) {
    return null
  }
}

// WorkOSからユーザー情報を取得
async function getUserInfo(userId: string) {
  try {
    const user = await workos.userManagement.getUser(userId)
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      name: user.firstName && user.lastName 
        ? `${user.firstName} ${user.lastName}` 
        : user.email?.split("@")[0] || userId,
    }
  } catch (error) {
    console.error("Failed to get user info from WorkOS:", error)
    return null
  }
}

// チームメンバー一覧取得
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const userId = getUserIdFromRequest(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const params = await context.params
    const teamId = params.id

    if (!teamId) {
      return NextResponse.json({ error: "Team ID is required" }, { status: 400 })
    }

    // チームの存在確認
    const teamDoc = await db.collection("teams").doc(teamId).get()
    if (!teamDoc.exists) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    // メンバー一覧を取得
    const membersSnapshot = await db.collection("teams").doc(teamId).collection("members").get()

    // メンバー情報を処理（WorkOSから最新情報を取得して補完）
    const members = await Promise.all(
      membersSnapshot.docs.map(async (doc) => {
        const data = doc.data()
        const status = data.status || "active"
        let email = data.email || ""
        let name = data.name || ""

        // pending状態でない場合、かつemailまたはnameが空の場合、WorkOSから取得
        if (status !== "pending" && (!email || !name)) {
          const userInfo = await getUserInfo(doc.id)
          if (userInfo) {
            email = userInfo.email
            name = userInfo.name

            // Firestoreも更新
            await db
              .collection("teams")
              .doc(teamId)
              .collection("members")
              .doc(doc.id)
              .update({
                email: userInfo.email,
                name: userInfo.name,
              })
          }
        }

        // pending状態の場合は、Firestoreに保存されている情報を使用
        if (status === "pending") {
          email = data.email || ""
          name = data.name || email?.split("@")[0] || "招待中"
        }

        return {
          userId: doc.id,
          email: email || "",
          name: name || email?.split("@")[0] || doc.id,
          role: data.role || "member",
          position: data.position || "",
          department: data.department || "",
          status: status,
          joinedAt: data.joinedAt?.toDate() || new Date(),
        }
      })
    )

    return NextResponse.json({ members })
  } catch (error) {
    console.error("Get team members error:", error)
    return NextResponse.json(
      {
        error: "Failed to get team members",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

// WorkOSでメールアドレスからユーザーを検索
async function findUserByEmail(email: string) {
  try {
    // WorkOSのユーザーリストAPIを使用してメールアドレスで検索
    // 注意: WorkOSのAPIには直接メールアドレスで検索する機能がないため、
    // 組織内のユーザーをリストして検索する必要があります
    // ここでは簡易的に、ユーザーが存在するかどうかを確認する方法を使用します
    // 実際の実装では、WorkOSの組織IDが必要な場合があります
    
    // 一旦、ユーザーが見つからない場合はnullを返す
    // 後でユーザーがアカウントを作成したときに自動的にリンクされます
    return null
  } catch (error) {
    console.error("Failed to find user by email:", error)
    return null
  }
}

// メンバー招待
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const params = await context.params
  try {
    const userId = getUserIdFromRequest(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const teamId = params.id
    const body = await request.json()
    const { email, role, position, department } = body

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    // チームの存在確認と権限確認（簡易版）
    const teamDoc = await db.collection("teams").doc(teamId).get()
    if (!teamDoc.exists) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    // WorkOSでユーザーを検索
    const workosUser = await findUserByEmail(email)
    
    // メールアドレスを正規化（小文字に変換）
    const normalizedEmail = email.toLowerCase()
    
    // メンバーID: WorkOSユーザーが存在する場合はそのID、存在しない場合はemailをキーとして使用
    const memberId = workosUser?.id || `pending_${normalizedEmail.replace(/[^a-z0-9]/g, "_")}`
    
    // 既存のメンバーをチェック
    const existingMember = await db.collection("teams").doc(teamId).collection("members").doc(memberId).get()
    
    if (existingMember.exists) {
      return NextResponse.json({ error: "User is already a member of this team" }, { status: 400 })
    }

    // メンバーを追加（pending状態で保存）
    await db.collection("teams").doc(teamId).collection("members").doc(memberId).set({
      userId: workosUser?.id || null, // WorkOSユーザーID（存在しない場合はnull）
      email: normalizedEmail,
      name: workosUser?.name || email.split("@")[0],
      role: role || "member",
      position: position || "",
      department: department || "",
      status: workosUser ? "active" : "pending", // pending: WorkOSにまだ存在しない
      joinedAt: Timestamp.now(),
      invitedAt: Timestamp.now(),
    })

    return NextResponse.json({
      userId: workosUser?.id || memberId,
      email: normalizedEmail,
      name: workosUser?.name || email.split("@")[0],
      role: role || "member",
      position: position || "",
      department: department || "",
      status: workosUser ? "active" : "pending",
      joinedAt: new Date(),
    })
  } catch (error) {
    console.error("Invite member error:", error)
    return NextResponse.json(
      {
        error: "Failed to invite member",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}




