import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/firebase-admin"
import { Timestamp } from "firebase-admin/firestore"
import jwt from "jsonwebtoken"
import { WorkOS } from "@workos-inc/node"

const workos = new WorkOS(process.env.WORKOS_API_KEY)

interface WorkOSTokenPayload {
  sub: string // ユーザーID
  email?: string
  [key: string]: any
}

// 認証ヘッダーからユーザーIDを取得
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

// チーム一覧取得
export async function GET(request: NextRequest) {
  try {
    const userId = getUserIdFromRequest(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // ユーザーがメンバーとして参加しているチームを取得
    const teamsSnapshot = await db.collection("teams").orderBy("createdAt", "desc").get()

    const teams = []
    for (const teamDoc of teamsSnapshot.docs) {
      const teamData = teamDoc.data()
      
      // メンバーコレクションを確認
      const membersSnapshot = await db.collection("teams").doc(teamDoc.id).collection("members").get()
      const memberIds = membersSnapshot.docs.map((doc) => doc.id)

      // ユーザーがメンバーである場合のみ含める
      if (memberIds.includes(userId)) {
        teams.push({
          id: teamDoc.id,
          name: teamData.name,
          description: teamData.description || "",
          icon: teamData.icon || "",
          createdAt: teamData.createdAt?.toDate() || new Date(),
          createdBy: teamData.createdBy || "",
        })
      }
    }

    return NextResponse.json({ teams })
  } catch (error) {
    console.error("Get teams error:", error)
    return NextResponse.json(
      {
        error: "Failed to get teams",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

// チーム作成
export async function POST(request: NextRequest) {
  try {
    const userId = getUserIdFromRequest(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { name, description, icon } = body

    if (!name) {
      return NextResponse.json({ error: "Team name is required" }, { status: 400 })
    }

    // WorkOSからユーザー情報を取得
    const userInfo = await getUserInfo(userId)
    if (!userInfo) {
      return NextResponse.json({ error: "Failed to get user information" }, { status: 500 })
    }

    // チームを作成
    const teamRef = db.collection("teams").doc()
    await teamRef.set({
      name,
      description: description || "",
      icon: icon || "",
      createdAt: Timestamp.now(),
      createdBy: userId,
    })

    // 作成者をオーナーとしてメンバーに追加
    const memberRef = db.collection("teams").doc(teamRef.id).collection("members").doc(userId)
    await memberRef.set({
      userId,
      email: userInfo.email,
      name: userInfo.name,
      role: "owner",
      position: "Owner",
      department: "Management",
      joinedAt: Timestamp.now(),
    })

    return NextResponse.json({
      id: teamRef.id,
      name,
      description: description || "",
      icon: icon || "",
      createdAt: new Date(),
      createdBy: userId,
    })
  } catch (error) {
    console.error("Create team error:", error)
    return NextResponse.json(
      {
        error: "Failed to create team",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

