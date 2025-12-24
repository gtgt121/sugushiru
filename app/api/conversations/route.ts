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

// 会話一覧取得
export async function GET(request: NextRequest) {
  try {
    const userId = getUserIdFromRequest(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const chatType = searchParams.get("chatType") || "personal"

    let conversationsSnapshot

    if (chatType === "personal") {
      // 個人チャット: ユーザーが作成した会話のみ
      // インデックスエラーを回避するため、最初からorderByなしで取得してメモリでソート
      conversationsSnapshot = await db
        .collection("conversations")
        .where("userId", "==", userId)
        .where("chatType", "==", "personal")
        .get()
    } else {
      // チーム共有チャット: ユーザーがメンバーであるチームの会話を取得
      // まず、ユーザーがメンバーであるチームIDのリストを取得
      const teamsSnapshot = await db.collection("teams").get()
      console.log(`Found ${teamsSnapshot.docs.length} teams in Firestore`)
      const userTeamIds: string[] = []

      // 並列でユーザーがメンバーかどうかを確認
      const teamChecks = teamsSnapshot.docs.map(async (teamDoc) => {
        const teamData = teamDoc.data()
        const isMember = await isTeamMember(userId, teamDoc.id)
        console.log(`Checking team membership: userId=${userId}, teamId=${teamDoc.id}, teamName=${teamData?.name}, isMember=${isMember}`)
        if (isMember) {
          return teamDoc.id
        }
        return null
      })

      const teamResults = await Promise.all(teamChecks)
      userTeamIds.push(...teamResults.filter((id): id is string => id !== null))

      console.log("Team shared chat - User team IDs:", userTeamIds)

      if (userTeamIds.length === 0) {
        // メンバーであるチームがない場合、空の結果を返す
        console.log("No teams found for user, returning empty conversations")
        return NextResponse.json({ conversations: [] })
      }

      // ユーザーがメンバーであるチームの会話を取得
      // 複数のteamIdでフィルタリングするため、in演算子を使用（最大10個まで）
      // 10個を超える場合は、複数のクエリに分割する必要がある
      try {
        if (userTeamIds.length <= 10) {
          conversationsSnapshot = await db
            .collection("conversations")
            .where("chatType", "==", "team")
            .where("teamId", "in", userTeamIds)
            .orderBy("updatedAt", "desc")
            .get()
        } else {
          // 10個を超える場合は、複数のクエリに分割
          const queries = []
          for (let i = 0; i < userTeamIds.length; i += 10) {
            const batch = userTeamIds.slice(i, i + 10)
            queries.push(
              db
                .collection("conversations")
                .where("chatType", "==", "team")
                .where("teamId", "in", batch)
                .get()
            )
          }
          const results = await Promise.all(queries)
          // すべての結果をマージ（型をanyにキャスト）
          conversationsSnapshot = {
            docs: results.flatMap((snapshot) => snapshot.docs),
            empty: results.every((snapshot) => snapshot.empty),
          } as any
        }
      } catch (error: any) {
        // インデックスエラーの場合、orderByなしで取得してからメモリでソート
        if (error.code === 9 || error.message?.includes("index")) {
          console.warn("Firestore index not found, fetching without orderBy and sorting in memory")
          if (userTeamIds.length <= 10) {
            conversationsSnapshot = await db
              .collection("conversations")
              .where("chatType", "==", "team")
              .where("teamId", "in", userTeamIds)
              .get()
          } else {
            const queries = []
            for (let i = 0; i < userTeamIds.length; i += 10) {
              const batch = userTeamIds.slice(i, i + 10)
              queries.push(
                db
                  .collection("conversations")
                  .where("chatType", "==", "team")
                  .where("teamId", "in", batch)
                  .get()
              )
            }
            const results = await Promise.all(queries)
            conversationsSnapshot = {
              docs: results.flatMap((snapshot) => snapshot.docs),
              empty: results.every((snapshot) => snapshot.empty),
            } as any
          }
        } else {
          throw error
        }
      }
    }

    console.log(`Found ${conversationsSnapshot.docs.length} conversations in Firestore for chatType: ${chatType}`)

    // チーム共有チャットの場合、チーム名を取得してタイトルに反映
    const conversations = await Promise.all(
      conversationsSnapshot.docs.map(async (doc) => {
        const data = doc.data()
        let title = data.title || "新しい会話"
        const teamId = data.teamId || ""
        let teamName = data.teamName || null

        // チーム共有チャットで、チーム名が保存されていない場合、取得して更新
        if (data.chatType === "team" && teamId && !teamName) {
          try {
            const teamDoc = await db.collection("teams").doc(teamId).get()
            if (teamDoc.exists) {
              teamName = teamDoc.data()?.name || ""
              if (teamName) {
                // タイトルにチーム名が含まれていない場合、更新
                if (!title.includes(teamName)) {
                  title = `${teamName} - チーム共有チャット`
                }
                // チーム名を保存（バックグラウンドで非同期更新）
                doc.ref.update({ title, teamName }).catch((error) => {
                  console.error("Failed to update conversation with team name:", error)
                })
              }
            }
          } catch (error) {
            console.error("Failed to get team name:", error)
          }
        } else if (data.chatType === "team" && teamName && !title.includes(teamName)) {
          // チーム名は保存されているが、タイトルに含まれていない場合
          title = `${teamName} - チーム共有チャット`
          // タイトルを更新（バックグラウンドで非同期更新）
          doc.ref.update({ title }).catch((error) => {
            console.error("Failed to update conversation title:", error)
          })
        }

        return {
          id: doc.id,
          teamId,
          userId: data.userId,
          title,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          documentIds: data.documentIds || [],
          chatType: data.chatType || "personal",
          isShared: data.isShared || false,
          difyConversationId: data.difyConversationId || null,
        }
      })
    )

    // メモリでソート（updatedAt降順）
    conversations.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())

    console.log(`Returning ${conversations.length} conversations for chatType: ${chatType}`)

    return NextResponse.json({ conversations })
  } catch (error) {
    console.error("Get conversations error:", error)
    return NextResponse.json(
      {
        error: "Failed to get conversations",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

// 会話作成
export async function POST(request: NextRequest) {
  try {
    const userId = getUserIdFromRequest(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { title, chatType, documentIds, teamId, teamName } = body

    // チーム共有チャットの場合、チーム名を取得（提供されていない場合）
    let finalTeamName = teamName
    if (chatType === "team" && teamId && !teamName) {
      try {
        const teamDoc = await db.collection("teams").doc(teamId).get()
        if (teamDoc.exists) {
          finalTeamName = teamDoc.data()?.name || ""
        }
      } catch (error) {
        console.error("Failed to get team name:", error)
      }
    }

    // チーム共有チャットの場合、タイトルにチーム名を含める
    let finalTitle = title || "新しい会話"
    if (chatType === "team" && finalTeamName) {
      finalTitle = `${finalTeamName} - チーム共有チャット`
    }

    const conversationRef = db.collection("conversations").doc()
    await conversationRef.set({
      teamId: teamId || "",
      userId,
      title: finalTitle,
      teamName: finalTeamName || null,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      documentIds: documentIds || [],
      chatType: chatType || "personal",
      isShared: chatType === "team",
    })

    const conversation = {
      id: conversationRef.id,
      teamId: teamId || "",
      userId,
      title: finalTitle,
      createdAt: new Date(),
      updatedAt: new Date(),
      documentIds: documentIds || [],
      chatType: chatType || "personal",
      isShared: chatType === "team",
    }

    return NextResponse.json(conversation)
  } catch (error) {
    console.error("Create conversation error:", error)
    return NextResponse.json(
      {
        error: "Failed to create conversation",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

