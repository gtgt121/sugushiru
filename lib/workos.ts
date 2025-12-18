// WorkOS認証ヘルパー関数
export interface WorkOSUser {
  id: string
  email: string
  firstName?: string
  lastName?: string
}

/**
 * WorkOSトークンを検証
 */
export async function verifyWorkOSToken(token: string): Promise<WorkOSUser | null> {
  try {
    const response = await fetch("/api/auth/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token }),
    })

    if (!response.ok) {
      return null
    }

    const data = await response.json()
    return data.user
  } catch (error) {
    console.error("[WorkOS] Token verification failed:", error)
    return null
  }
}

/**
 * アクセストークンからユーザー情報を取得
 */
export async function getUserInfo(token: string): Promise<WorkOSUser | null> {
  try {
    const response = await fetch("/api/auth/user", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    if (!response.ok) {
      return null
    }

    return await response.json()
  } catch (error) {
    console.error("[WorkOS] Failed to get user info:", error)
    return null
  }
}

/**
 * ログインURLを取得
 */
export async function getLoginUrl(): Promise<string | null> {
  try {
    const response = await fetch("/api/auth/login")
    if (!response.ok) {
      return null
    }
    const data = await response.json()
    return data.url
  } catch (error) {
    console.error("[WorkOS] Failed to get login URL:", error)
    return null
  }
}

/**
 * ログアウト
 */
export async function logout(): Promise<boolean> {
  try {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
    })
    return response.ok
  } catch (error) {
    console.error("[WorkOS] Failed to logout:", error)
    return false
  }
}
