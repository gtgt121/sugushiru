import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/firebase-admin"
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
      return false
    }
    
    const memberData = memberDoc.data()
    const status = memberData?.status
    
    // statusが設定されていない場合は、メンバーとして認識（後方互換性のため）
    if (!status) {
      return true
    }
    
    // activeまたはpendingの場合はメンバーとして認識
    return status === "active" || status === "pending"
  } catch (error) {
    console.error("Failed to check team membership:", error, { userId, teamId })
    return false
  }
}

// テキスト内でクエリを検索（大文字小文字を区別しない）
function matchesQuery(text: string, query: string): boolean {
  return text.toLowerCase().includes(query.toLowerCase())
}

// テキスト内でクエリにマッチする部分を抽出（前後のコンテキストを含む）
function extractMatchContext(text: string, query: string, contextLength: number = 50): string {
  const lowerText = text.toLowerCase()
  const lowerQuery = query.toLowerCase()
  const index = lowerText.indexOf(lowerQuery)
  
  if (index === -1) {
    return text.substring(0, Math.min(contextLength, text.length))
  }
  
  const start = Math.max(0, index - contextLength)
  const end = Math.min(text.length, index + query.length + contextLength)
  let extracted = text.substring(start, end)
  
  if (start > 0) {
    extracted = "..." + extracted
  }
  if (end < text.length) {
    extracted = extracted + "..."
  }
  
  return extracted
}

export async function GET(request: NextRequest) {
  try {
    const userId = getUserIdFromRequest(request)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const query = searchParams.get("q") || ""
    const type = searchParams.get("type") || "all" // "all" | "conversation" | "message"
    const documentId = searchParams.get("documentId") || "all"
    const dateFrom = searchParams.get("dateFrom")
    const dateTo = searchParams.get("dateTo")

    if (!query.trim()) {
      return NextResponse.json({ results: [] })
    }

    const results: Array<{
      id: string
      type: "conversation" | "message"
      conversationId: string
      messageId?: string // メッセージ検索の場合のメッセージID
      title: string
      content: string
      timestamp: Date
      documentIds?: string[]
      documentNames?: string[]
      matchedText?: string
    }> = []

    // ユーザーがアクセス可能な会話を取得
    // 個人チャット: ユーザーが作成した会話
    const personalConversationsSnapshot = await db
      .collection("conversations")
      .where("userId", "==", userId)
      .where("chatType", "==", "personal")
      .get()

    // チーム共有チャット: ユーザーがメンバーであるチームの会話
    const teamsSnapshot = await db.collection("teams").get()
    const userTeamIds: string[] = []

    const teamChecks = teamsSnapshot.docs.map(async (teamDoc) => {
      const isMember = await isTeamMember(userId, teamDoc.id)
      if (isMember) {
        return teamDoc.id
      }
      return null
    })

    const teamResults = await Promise.all(teamChecks)
    userTeamIds.push(...teamResults.filter((id): id is string => id !== null))

    let teamConversationsSnapshot: any = { docs: [] }
    if (userTeamIds.length > 0) {
      if (userTeamIds.length <= 10) {
        teamConversationsSnapshot = await db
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
        teamConversationsSnapshot = {
          docs: results.flatMap((snapshot) => snapshot.docs),
          empty: results.every((snapshot) => snapshot.empty),
        }
      }
    }

    // すべての会話をマージ
    const allConversations = [
      ...personalConversationsSnapshot.docs,
      ...teamConversationsSnapshot.docs,
    ]

    // 会話のタイトルで検索
    if (type === "all" || type === "conversation") {
      for (const convDoc of allConversations) {
        const convData = convDoc.data()
        const chatType = convData.chatType || "personal"
        const convUserId = convData.userId || ""
        const convTeamId = convData.teamId || ""

        // 権限チェック: 個人チャットは作成者のみ、チーム共有チャットはチームメンバーのみ
        if (chatType === "personal") {
          if (convUserId !== userId) {
            continue // 作成者でない場合はスキップ
          }
        } else if (chatType === "team") {
          if (!convTeamId || !userTeamIds.includes(convTeamId)) {
            continue // メンバーでないチームの会話はスキップ
          }
        } else {
          continue // 不明なチャットタイプはスキップ
        }

        const title = convData.title || ""
        const updatedAt = convData.updatedAt?.toDate() || convData.createdAt?.toDate() || new Date()

        // 日付フィルタ
        if (dateFrom) {
          const fromDate = new Date(dateFrom)
          if (updatedAt < fromDate) continue
        }
        if (dateTo) {
          const toDate = new Date(dateTo)
          toDate.setHours(23, 59, 59, 999) // 終了日の終わりまで
          if (updatedAt > toDate) continue
        }

        // タイトルでマッチ
        if (matchesQuery(title, query)) {
          results.push({
            id: `conv-${convDoc.id}`,
            type: "conversation",
            conversationId: convDoc.id,
            title,
            content: title,
            timestamp: updatedAt,
            documentIds: convData.documentIds || [],
            matchedText: extractMatchContext(title, query),
          })
        }
      }
    }

    // メッセージの内容で検索
    if (type === "all" || type === "message") {
      for (const convDoc of allConversations) {
        const convData = convDoc.data()
        const chatType = convData.chatType || "personal"
        const convUserId = convData.userId || ""
        const convTeamId = convData.teamId || ""
        const conversationId = convDoc.id

        // 権限チェック: 個人チャットは作成者のみ、チーム共有チャットはチームメンバーのみ
        if (chatType === "personal") {
          if (convUserId !== userId) {
            continue // 作成者でない場合はスキップ
          }
        } else if (chatType === "team") {
          if (!convTeamId || !userTeamIds.includes(convTeamId)) {
            continue // メンバーでないチームの会話はスキップ
          }
        } else {
          continue // 不明なチャットタイプはスキップ
        }

        // メッセージを取得
        let messagesSnapshot
        try {
          messagesSnapshot = await db
            .collection("conversations")
            .doc(conversationId)
            .collection("messages")
            .get()
        } catch (error) {
          console.error("Failed to fetch messages for conversation:", conversationId, error)
          continue
        }

        for (const msgDoc of messagesSnapshot.docs) {
          const msgData = msgDoc.data()
          const content = msgData.content || ""
          const timestamp = msgData.timestamp?.toDate() || new Date()

          // 日付フィルタ
          if (dateFrom) {
            const fromDate = new Date(dateFrom)
            if (timestamp < fromDate) continue
          }
          if (dateTo) {
            const toDate = new Date(dateTo)
            toDate.setHours(23, 59, 59, 999)
            if (timestamp > toDate) continue
          }

          // メッセージ内容でマッチ
          if (matchesQuery(content, query)) {
            results.push({
              id: `msg-${msgDoc.id}`,
              type: "message",
              conversationId,
              messageId: msgDoc.id, // メッセージIDを追加
              title: convData.title || "無題の会話",
              content,
              timestamp,
              documentIds: convData.documentIds || [],
              matchedText: extractMatchContext(content, query),
            })
          }
        }
      }
    }

    // 資料フィルタ（documentIdが指定されている場合）
    let filteredResults = results
    if (documentId !== "all") {
      // documentIdでフィルタリング
      filteredResults = results.filter((r) => {
        // documentIdsに含まれているか確認
        return r.documentIds?.includes(documentId) || false
      })
    }

    // タイムスタンプでソート（新しい順）
    filteredResults.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())

    return NextResponse.json({ results: filteredResults })
  } catch (error) {
    console.error("Search error:", error)
    return NextResponse.json(
      {
        error: "Failed to search",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

