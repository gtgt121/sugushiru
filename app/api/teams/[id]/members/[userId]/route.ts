import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/firebase-admin"
import jwt from "jsonwebtoken"
import { canManageMembers } from "@/lib/cerbos-server"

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

// メンバー権限更新
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string; userId: string }> },
) {
  const params = await context.params
  try {
    const currentUserId = getUserIdFromRequest(request)
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const teamId = params.id
    const memberUserId = params.userId
    const body = await request.json()
    const { role, position, department } = body

    // チームの存在確認
    const teamDoc = await db.collection("teams").doc(teamId).get()
    if (!teamDoc.exists) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    const teamData = teamDoc.data()

    // 現在のユーザーがチームのメンバーかどうかを確認
    const currentMemberDoc = await db
      .collection("teams")
      .doc(teamId)
      .collection("members")
      .doc(currentUserId)
      .get()

    if (!currentMemberDoc.exists) {
      return NextResponse.json({ error: "You are not a member of this team" }, { status: 403 })
    }

    const currentMemberData = currentMemberDoc.data()
    const userRole = currentMemberData?.role || "member"

    // Cerbosでメンバー管理権限をチェック
    const canManage = await canManageMembers(currentUserId, userRole, teamId, {
      department: teamData?.department || "",
      createdBy: teamData?.createdBy || "",
    })

    if (!canManage) {
      return NextResponse.json(
        { error: "You don't have permission to manage members of this team" },
        { status: 403 },
      )
    }

    // メンバー情報を更新
    const memberRef = db.collection("teams").doc(teamId).collection("members").doc(memberUserId)
    const memberDoc = await memberRef.get()

    if (!memberDoc.exists) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    const updateData: any = {}
    if (role) updateData.role = role
    if (position !== undefined) updateData.position = position
    if (department !== undefined) updateData.department = department

    await memberRef.update(updateData)

    const updatedData = memberDoc.data()
    return NextResponse.json({
      userId: memberUserId,
      email: updatedData?.email || "",
      name: updatedData?.name || "",
      role: role || updatedData?.role || "member",
      position: position !== undefined ? position : updatedData?.position || "",
      department: department !== undefined ? department : updatedData?.department || "",
      joinedAt: updatedData?.joinedAt?.toDate() || new Date(),
    })
  } catch (error) {
    console.error("Update member error:", error)
    return NextResponse.json(
      {
        error: "Failed to update member",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

// メンバー削除
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string; userId: string }> },
) {
  const params = await context.params
  try {
    const currentUserId = getUserIdFromRequest(request)
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const teamId = params.id
    const memberUserId = params.userId

    // チームの存在確認
    const teamDoc = await db.collection("teams").doc(teamId).get()
    if (!teamDoc.exists) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    const teamData = teamDoc.data()

    // 現在のユーザーがチームのメンバーかどうかを確認
    const currentMemberDoc = await db
      .collection("teams")
      .doc(teamId)
      .collection("members")
      .doc(currentUserId)
      .get()

    if (!currentMemberDoc.exists) {
      return NextResponse.json({ error: "You are not a member of this team" }, { status: 403 })
    }

    const currentMemberData = currentMemberDoc.data()
    const userRole = currentMemberData?.role || "member"

    // Cerbosでメンバー管理権限をチェック
    const canManage = await canManageMembers(currentUserId, userRole, teamId, {
      department: teamData?.department || "",
      createdBy: teamData?.createdBy || "",
    })

    if (!canManage) {
      return NextResponse.json(
        { error: "You don't have permission to remove members from this team" },
        { status: 403 },
      )
    }

    // メンバーを削除
    await db.collection("teams").doc(teamId).collection("members").doc(memberUserId).delete()

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Remove member error:", error)
    return NextResponse.json(
      {
        error: "Failed to remove member",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}




