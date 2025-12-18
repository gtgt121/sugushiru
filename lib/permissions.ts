// Cerbos権限チェッククライアント
export interface Principal {
  id: string
  roles: string[]
  attr: {
    department: string
    position: string
  }
}

export interface Resource {
  kind: "document" | "conversation" | "team"
  id: string
  attr: Record<string, any>
}

export type Action = "view" | "edit" | "delete" | "share" | "invite" | "manage_members"

export interface PermissionCheckResult {
  allowed: boolean
  resource: string
  action: string
}

class PermissionsClient {
  private apiUrl: string

  constructor() {
    this.apiUrl = process.env.NEXT_PUBLIC_CERBOS_API_URL || ""
  }

  async checkPermission(principal: Principal, resource: Resource, action: Action): Promise<boolean> {
    try {
      // Python APIを介してCerbosに権限チェックを送信
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/permissions/check`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("workos_token")}`,
        },
        body: JSON.stringify({
          principal,
          resource,
          action,
        }),
      })

      if (!response.ok) {
        console.error("[v0] Permission check failed:", response.status)
        return false
      }

      const result: PermissionCheckResult = await response.json()
      return result.allowed
    } catch (error) {
      console.error("[v0] Permission check error:", error)
      return false
    }
  }

  async checkBulkPermissions(
    principal: Principal,
    checks: Array<{ resource: Resource; action: Action }>,
  ): Promise<Map<string, boolean>> {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/permissions/check-bulk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("workos_token")}`,
        },
        body: JSON.stringify({
          principal,
          checks,
        }),
      })

      if (!response.ok) {
        console.error("[v0] Bulk permission check failed:", response.status)
        return new Map()
      }

      const results: PermissionCheckResult[] = await response.json()
      const resultMap = new Map<string, boolean>()

      results.forEach((result) => {
        const key = `${result.resource}:${result.action}`
        resultMap.set(key, result.allowed)
      })

      return resultMap
    } catch (error) {
      console.error("[v0] Bulk permission check error:", error)
      return new Map()
    }
  }
}

export const permissionsClient = new PermissionsClient()

// ヘルパー関数
export async function canViewDocument(userId: string, userRole: string, document: any, userDepartment: string) {
  return await permissionsClient.checkPermission(
    {
      id: userId,
      roles: [userRole],
      attr: { department: userDepartment, position: "" },
    },
    {
      kind: "document",
      id: document.id,
      attr: {
        department: document.department,
        uploadedBy: document.uploadedBy,
        sharedWith: document.sharedWith,
      },
    },
    "view",
  )
}

export async function canEditDocument(userId: string, userRole: string, document: any, userDepartment: string) {
  return await permissionsClient.checkPermission(
    {
      id: userId,
      roles: [userRole],
      attr: { department: userDepartment, position: "" },
    },
    {
      kind: "document",
      id: document.id,
      attr: {
        department: document.department,
        uploadedBy: document.uploadedBy,
        sharedWith: document.sharedWith,
      },
    },
    "edit",
  )
}

export async function canDeleteDocument(userId: string, userRole: string, document: any, userDepartment: string) {
  return await permissionsClient.checkPermission(
    {
      id: userId,
      roles: [userRole],
      attr: { department: userDepartment, position: "" },
    },
    {
      kind: "document",
      id: document.id,
      attr: {
        department: document.department,
        uploadedBy: document.uploadedBy,
        sharedWith: document.sharedWith,
      },
    },
    "delete",
  )
}
