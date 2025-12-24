import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/firebase-admin"
import { Timestamp } from "firebase-admin/firestore"
import jwt from "jsonwebtoken"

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

// ユーザーがチームのメンバーかどうかを確認
async function isTeamMember(userId: string, teamId: string): Promise<boolean> {
  try {
    const memberDoc = await db
      .collection("teams")
      .doc(teamId)
      .collection("members")
      .doc(userId)
      .get()
    
    if (!memberDoc.exists) {
      console.warn("Team member document not found", { userId, teamId })
      return false
    }
    
    const memberData = memberDoc.data()
    const status = memberData?.status
    
    // statusが設定されていない場合は、メンバーとして認識（後方互換性のため）
    if (!status) {
      console.warn("Team member status is not set, treating as active", { userId, teamId })
      return true
    }
    
    // activeまたはpendingの場合はメンバーとして認識
    return status === "active" || status === "pending"
  } catch (error) {
    console.error("Failed to check team membership:", error, { userId, teamId })
    return false
  }
}

// メッセージ一覧取得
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
    const conversationId = params.id

    // 会話の存在確認
    const conversationDoc = await db.collection("conversations").doc(conversationId).get()
    if (!conversationDoc.exists) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 })
    }

    const conversationData = conversationDoc.data()
    const chatType = conversationData?.chatType || "personal"
    const teamId = conversationData?.teamId || ""

    // 権限チェック: 個人チャットは作成者のみ、チーム共有チャットはチームメンバー全員
    if (chatType === "personal") {
      if (conversationData?.userId !== userId) {
        console.error("Permission denied: User is not the creator of this personal conversation", {
          userId,
          conversationUserId: conversationData?.userId,
          conversationId,
        })
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
    } else if (chatType === "team") {
      // チーム共有チャットの場合、チームメンバーかどうかを確認
      if (!teamId) {
        console.error("Permission denied: Team ID is missing", {
          userId,
          conversationId,
          chatType,
        })
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
      const isMember = await isTeamMember(userId, teamId)
      if (!isMember) {
        console.error("Permission denied: User is not a member of the team", {
          userId,
          teamId,
          conversationId,
        })
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
    } else {
      console.error("Permission denied: Invalid chat type", {
        userId,
        conversationId,
        chatType,
      })
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // メッセージ一覧を取得
    let messagesSnapshot
    try {
      messagesSnapshot = await db
        .collection("conversations")
        .doc(conversationId)
        .collection("messages")
        .orderBy("timestamp", "asc")
        .get()
    } catch (error: any) {
      // インデックスエラーの場合、orderByなしで取得してからメモリでソート
      if (error.code === 9 || error.message?.includes("index")) {
        console.warn("Firestore index not found, fetching without orderBy and sorting in memory")
        messagesSnapshot = await db
          .collection("conversations")
          .doc(conversationId)
          .collection("messages")
          .get()
      } else {
        throw error
      }
    }

    const messages = messagesSnapshot.docs.map((doc) => {
      const data = doc.data()
      return {
        id: doc.id,
        conversationId,
        role: data.role,
        content: data.content,
        timestamp: data.timestamp?.toDate() || new Date(),
        rating: data.rating,
      }
    })

    // インデックスエラーの場合、メモリでソート
    if (messages.length > 0 && messages[0].timestamp) {
      messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
    }

    return NextResponse.json({ messages })
  } catch (error) {
    console.error("Get messages error:", error)
    return NextResponse.json(
      {
        error: "Failed to get messages",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

// メッセージ保存
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const userId = getUserIdFromRequest(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const params = await context.params
    const conversationId = params.id
    const body = await request.json()
    const { role, content, title } = body

    if (!role || !content) {
      return NextResponse.json({ error: "Role and content are required" }, { status: 400 })
    }

    // 会話の存在確認
    const conversationRef = db.collection("conversations").doc(conversationId)
    const conversationDoc = await conversationRef.get()

    if (!conversationDoc.exists) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 })
    }

    const conversationData = conversationDoc.data()
    const chatType = conversationData?.chatType || "personal"
    const teamId = conversationData?.teamId || ""

    // 権限チェック: 個人チャットは作成者のみ、チーム共有チャットはチームメンバー全員
    if (chatType === "personal") {
      if (conversationData?.userId !== userId) {
        console.error("Permission denied: User is not the creator of this personal conversation", {
          userId,
          conversationUserId: conversationData?.userId,
          conversationId,
        })
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
    } else if (chatType === "team") {
      // チーム共有チャットの場合、チームメンバーかどうかを確認
      if (!teamId) {
        console.error("Permission denied: Team ID is missing", {
          userId,
          conversationId,
          chatType,
        })
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
      const isMember = await isTeamMember(userId, teamId)
      if (!isMember) {
        console.error("Permission denied: User is not a member of the team", {
          userId,
          teamId,
          conversationId,
        })
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
    } else {
      console.error("Permission denied: Invalid chat type", {
        userId,
        conversationId,
        chatType,
      })
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // メッセージを保存
    const messageRef = conversationRef.collection("messages").doc()
    await messageRef.set({
      role,
      content,
      timestamp: Timestamp.now(),
    })

    // タイトルが提供された場合、会話のタイトルを更新
    if (title) {
      await conversationRef.update({
        title,
        updatedAt: Timestamp.now(),
      })
    } else {
      // タイトルが提供されていない場合でも、updatedAtを更新
      await conversationRef.update({
        updatedAt: Timestamp.now(),
      })
    }

    const message = {
      id: messageRef.id,
      conversationId,
      role,
      content,
      timestamp: new Date(),
    }

    return NextResponse.json(message)
  } catch (error) {
    console.error("Save message error:", error)
    return NextResponse.json(
      {
        error: "Failed to save message",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

