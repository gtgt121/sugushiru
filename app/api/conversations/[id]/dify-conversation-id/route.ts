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

// Difyのconversation_idを保存
export async function PUT(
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
    const { difyConversationId } = body

    if (!difyConversationId) {
      return NextResponse.json({ error: "difyConversationId is required" }, { status: 400 })
    }

    const conversationRef = db.collection("conversations").doc(conversationId)
    const conversationDoc = await conversationRef.get()

    if (!conversationDoc.exists) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 })
    }

    const conversationData = conversationDoc.data()
    if (conversationData?.userId !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await conversationRef.update({
      difyConversationId,
      updatedAt: Timestamp.now(),
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Update dify conversation id error:", error)
    return NextResponse.json(
      {
        error: "Failed to update dify conversation id",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}





