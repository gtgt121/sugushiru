// サーバーサイド用Cerbos権限チェッククライアント
import type { Principal, Resource, Action } from "./permissions"

interface CerbosCheckRequest {
  principal: {
    id: string
    roles: string[]
    attr: Record<string, any>
  }
  resource: {
    kind: string
    id: string
    attr: Record<string, any>
  }
  actions: string[]
}

interface CerbosCheckResponse {
  resourceKind: string
  resourceId: string
  actions: Record<string, "EFFECT_ALLOW" | "EFFECT_DENY">
}

class CerbosServerClient {
  private cerbosUrl: string

  constructor() {
    // CerbosのURLを環境変数から取得（デフォルト: localhost:3592）
    const host = process.env.CERBOS_HOST || "localhost:3592"
    this.cerbosUrl = host.startsWith("http") ? host : `http://${host}`
  }

  /**
   * 権限チェックを実行
   */
  async checkPermission(
    principal: Principal,
    resource: Resource,
    action: Action,
  ): Promise<boolean> {
    try {
      // Cerbosが利用できない場合は、デフォルトでtrueを返す（開発環境でのフォールバック）
      if (!this.cerbosUrl || this.cerbosUrl === "http://localhost:3592") {
        try {
          const testResponse = await fetch(`${this.cerbosUrl}/api/check/resources`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              principal: { id: "test", roles: [], attr: {} },
              resources: [{ resource: { kind: "test", id: "test", attr: {} }, actions: ["view"] }],
            }),
          })
          // 接続テストが失敗した場合は、フォールバック
          if (!testResponse.ok) {
            console.warn("[Cerbos] Service not available, skipping permission check")
            return true // 開発環境ではデフォルトで許可
          }
        } catch (e) {
          console.warn("[Cerbos] Service not available, skipping permission check")
          return true // 開発環境ではデフォルトで許可
        }
      }

      const response = await fetch(`${this.cerbosUrl}/api/check/resources`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          principal: {
            id: principal.id,
            roles: principal.roles,
            attr: principal.attr,
          },
          resources: [
            {
              resource: {
                kind: resource.kind,
                id: resource.id,
                attr: resource.attr,
              },
              actions: [action],
            },
          ],
        }),
      })

      if (!response.ok) {
        console.error(`[Cerbos] Permission check failed: ${response.status} ${response.statusText}`)
        // エラーの場合はデフォルトでfalseを返す（セキュア）
        return false
      }

      const result = await response.json()
      const resourceResult = result.results?.[0]

      if (!resourceResult) {
        console.error("[Cerbos] No result returned")
        return false
      }

      const actionResult = resourceResult.actions?.[action]
      return actionResult === "EFFECT_ALLOW"
    } catch (error) {
      console.error("[Cerbos] Permission check error:", error)
      // エラーの場合はデフォルトでfalseを返す（セキュア）
      // ただし、Cerbosサービスが起動していない場合はtrueを返す（開発環境用）
      if (error instanceof Error && error.message.includes("ECONNREFUSED")) {
        console.warn("[Cerbos] Service not available, allowing by default (development mode)")
        return true
      }
      return false
    }
  }

  /**
   * 複数の権限チェックを一括で実行
   */
  async checkBulkPermissions(
    principal: Principal,
    checks: Array<{ resource: Resource; action: Action }>,
  ): Promise<Map<string, boolean>> {
    try {
      const response = await fetch(`${this.cerbosUrl}/api/check/resources`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          principal: {
            id: principal.id,
            roles: principal.roles,
            attr: principal.attr,
          },
          resources: checks.map((check) => ({
            resource: {
              kind: check.resource.kind,
              id: check.resource.id,
              attr: check.resource.attr,
            },
            actions: [check.action],
          })),
        } as {
          principal: CerbosCheckRequest["principal"]
          resources: Array<{
            resource: CerbosCheckRequest["resource"]
            actions: string[]
          }>
        }),
      })

      if (!response.ok) {
        console.error(`[Cerbos] Bulk permission check failed: ${response.status} ${response.statusText}`)
        return new Map()
      }

      const result = await response.json()
      const resultMap = new Map<string, boolean>()

      if (result.results) {
        result.results.forEach((resourceResult: any, index: number) => {
          const check = checks[index]
          if (check) {
            const key = `${check.resource.kind}:${check.resource.id}:${check.action}`
            const actionResult = resourceResult.actions[check.action]
            resultMap.set(key, actionResult === "EFFECT_ALLOW")
          }
        })
      }

      return resultMap
    } catch (error) {
      console.error("[Cerbos] Bulk permission check error:", error)
      return new Map()
    }
  }
}

export const cerbosServer = new CerbosServerClient()

/**
 * チームの権限チェック用ヘルパー関数
 */
export async function canCreateTeam(userId: string, userRole: string = "member"): Promise<boolean> {
  // チーム作成は誰でも可能（将来的に制限を追加する場合はここで変更）
  // 例: 管理者のみが作成可能にする場合
  // return userRole === "admin" || userRole === "owner"
  return true
}

export async function canViewTeam(
  userId: string,
  userRole: string,
  teamId: string,
  teamAttributes: Record<string, any> = {},
): Promise<boolean> {
  return await cerbosServer.checkPermission(
    {
      id: userId,
      roles: [userRole],
      attr: {
        department: teamAttributes.department || "",
        position: teamAttributes.position || "",
      },
    },
    {
      kind: "team",
      id: teamId,
      attr: teamAttributes,
    },
    "view",
  )
}

export async function canEditTeam(
  userId: string,
  userRole: string,
  teamId: string,
  teamAttributes: Record<string, any> = {},
): Promise<boolean> {
  return await cerbosServer.checkPermission(
    {
      id: userId,
      roles: [userRole],
      attr: {
        department: teamAttributes.department || "",
        position: teamAttributes.position || "",
      },
    },
    {
      kind: "team",
      id: teamId,
      attr: teamAttributes,
    },
    "edit",
  )
}

export async function canDeleteTeam(
  userId: string,
  userRole: string,
  teamId: string,
  teamAttributes: Record<string, any> = {},
): Promise<boolean> {
  return await cerbosServer.checkPermission(
    {
      id: userId,
      roles: [userRole],
      attr: {
        department: teamAttributes.department || "",
        position: teamAttributes.position || "",
      },
    },
    {
      kind: "team",
      id: teamId,
      attr: teamAttributes,
    },
    "delete",
  )
}

export async function canInviteMember(
  userId: string,
  userRole: string,
  teamId: string,
  teamAttributes: Record<string, any> = {},
): Promise<boolean> {
  return await cerbosServer.checkPermission(
    {
      id: userId,
      roles: [userRole],
      attr: {
        department: teamAttributes.department || "",
        position: teamAttributes.position || "",
      },
    },
    {
      kind: "team",
      id: teamId,
      attr: teamAttributes,
    },
    "invite",
  )
}

export async function canManageMembers(
  userId: string,
  userRole: string,
  teamId: string,
  teamAttributes: Record<string, any> = {},
): Promise<boolean> {
  return await cerbosServer.checkPermission(
    {
      id: userId,
      roles: [userRole],
      attr: {
        department: teamAttributes.department || "",
        position: teamAttributes.position || "",
      },
    },
    {
      kind: "team",
      id: teamId,
      attr: teamAttributes,
    },
    "manage_members",
  )
}

