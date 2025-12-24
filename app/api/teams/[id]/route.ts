import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/firebase-admin"
import { Timestamp } from "firebase-admin/firestore"
import jwt from "jsonwebtoken"
import { canViewTeam, canEditTeam, canDeleteTeam } from "@/lib/cerbos-server"

interface WorkOSTokenPayload {
  sub: string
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

// チーム情報取得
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

    const teamData = teamDoc.data()

    // ユーザーがチームのメンバーかどうかを確認
    const memberDoc = await db
      .collection("teams")
      .doc(teamId)
      .collection("members")
      .doc(userId)
      .get()

    if (!memberDoc.exists) {
      return NextResponse.json({ error: "You are not a member of this team" }, { status: 403 })
    }

    const memberData = memberDoc.data()
    const userRole = memberData?.role || "member"

    // Cerbosでチーム閲覧権限をチェック
    const canView = await canViewTeam(userId, userRole, teamId, {
      department: teamData?.department || "",
      createdBy: teamData?.createdBy || "",
    })

    if (!canView) {
      return NextResponse.json({ error: "You don't have permission to view this team" }, { status: 403 })
    }

    return NextResponse.json({
      id: teamDoc.id,
      name: teamData?.name || "",
      description: teamData?.description || "",
      icon: teamData?.icon || "",
      createdAt: teamData?.createdAt?.toDate() || new Date(),
      createdBy: teamData?.createdBy || "",
    })
  } catch (error) {
    console.error("Get team error:", error)
    return NextResponse.json(
      {
        error: "Failed to get team",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

// チーム更新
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
    const teamId = params.id
    const body = await request.json()
    const { name, description, icon } = body

    if (!teamId) {
      return NextResponse.json({ error: "Team ID is required" }, { status: 400 })
    }

    // チームの存在確認
    const teamDoc = await db.collection("teams").doc(teamId).get()
    if (!teamDoc.exists) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    const teamData = teamDoc.data()

    // ユーザーがチームのメンバーかどうかを確認
    const memberDoc = await db
      .collection("teams")
      .doc(teamId)
      .collection("members")
      .doc(userId)
      .get()

    if (!memberDoc.exists) {
      return NextResponse.json({ error: "You are not a member of this team" }, { status: 403 })
    }

    const memberData = memberDoc.data()
    const userRole = memberData?.role || "member"

    // Cerbosでチーム編集権限をチェック
    const canEdit = await canEditTeam(userId, userRole, teamId, {
      department: teamData?.department || "",
      createdBy: teamData?.createdBy || "",
    })

    if (!canEdit) {
      return NextResponse.json(
        { error: "You don't have permission to edit this team" },
        { status: 403 },
      )
    }

    // チーム情報を更新
    const updateData: any = {}
    if (name !== undefined) updateData.name = name
    if (description !== undefined) updateData.description = description
    if (icon !== undefined) updateData.icon = icon

    await teamDoc.ref.update(updateData)

    const updatedData = (await teamDoc.ref.get()).data()
    return NextResponse.json({
      id: teamDoc.id,
      name: updatedData?.name || "",
      description: updatedData?.description || "",
      icon: updatedData?.icon || "",
      createdAt: updatedData?.createdAt?.toDate() || new Date(),
      createdBy: updatedData?.createdBy || "",
    })
  } catch (error) {
    console.error("Update team error:", error)
    return NextResponse.json(
      {
        error: "Failed to update team",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

// チーム削除
export async function DELETE(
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

    const teamData = teamDoc.data()

    // ユーザーがチームのメンバーかどうかを確認
    const memberDoc = await db
      .collection("teams")
      .doc(teamId)
      .collection("members")
      .doc(userId)
      .get()

    if (!memberDoc.exists) {
      return NextResponse.json({ error: "You are not a member of this team" }, { status: 403 })
    }

    const memberData = memberDoc.data()
    const userRole = memberData?.role || "member"

    // Cerbosでチーム削除権限をチェック
    const canDelete = await canDeleteTeam(userId, userRole, teamId, {
      department: teamData?.department || "",
      createdBy: teamData?.createdBy || "",
    })

    if (!canDelete) {
      return NextResponse.json(
        { error: "You don't have permission to delete this team" },
        { status: 403 },
      )
    }

    // チームに紐づくメンバーをすべて削除
    const membersSnapshot = await teamDoc.ref.collection("members").get()
    const deletePromises = membersSnapshot.docs.map((doc) => doc.ref.delete())
    await Promise.all(deletePromises)

    // チームを削除
    await teamDoc.ref.delete()

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Delete team error:", error)
    return NextResponse.json(
      {
        error: "Failed to delete team",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}




