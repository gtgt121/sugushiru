"use client"

import { useEffect, useState, useCallback } from "react"
import { getUserInfo, getLoginUrl, logout as logoutApi, type WorkOSUser } from "@/lib/workos"

const TOKEN_KEY = "workos_token"
const USER_KEY = "workos_user"

export function useAuth() {
  const [user, setUser] = useState<WorkOSUser | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // 初期化時にトークンとユーザー情報を読み込む
  useEffect(() => {
    const loadAuth = async () => {
      try {
        const storedToken = localStorage.getItem(TOKEN_KEY)
        const storedUser = localStorage.getItem(USER_KEY)

        if (storedToken) {
          setToken(storedToken)
          
          // ストレージにユーザー情報がある場合はそれを使用
          if (storedUser) {
            try {
              setUser(JSON.parse(storedUser))
            } catch (e) {
              // パースエラーは無視
            }
          }

          // トークンから最新のユーザー情報を取得
          const userInfo = await getUserInfo(storedToken)
          if (userInfo) {
            setUser(userInfo)
            localStorage.setItem(USER_KEY, JSON.stringify(userInfo))
          } else {
            // トークンが無効な場合
            localStorage.removeItem(TOKEN_KEY)
            localStorage.removeItem(USER_KEY)
            setToken(null)
            setUser(null)
          }
        }
      } catch (error) {
        console.error("Failed to load auth:", error)
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem(USER_KEY)
      } finally {
        setIsLoading(false)
      }
    }

    loadAuth()
  }, [])

  // URLパラメータからトークンを取得（コールバック時）
  useEffect(() => {
    if (typeof window === "undefined") return

    const urlParams = new URLSearchParams(window.location.search)
    const callbackToken = urlParams.get("token")
    const userId = urlParams.get("user_id")

    if (callbackToken && !token) {
      // コールバックからトークンを取得
      setToken(callbackToken)
      localStorage.setItem(TOKEN_KEY, callbackToken)

      // ユーザー情報を取得
      getUserInfo(callbackToken).then((userInfo) => {
        if (userInfo) {
          setUser(userInfo)
          localStorage.setItem(USER_KEY, JSON.stringify(userInfo))
        }
      })

      // URLからパラメータを削除
      const newUrl = new URL(window.location.href)
      newUrl.searchParams.delete("token")
      newUrl.searchParams.delete("user_id")
      window.history.replaceState({}, "", newUrl.toString())
    }
  }, [token])

  const login = useCallback(async () => {
    try {
      const loginUrl = await getLoginUrl()
      if (loginUrl) {
        window.location.href = loginUrl
      } else {
        console.error("Failed to get login URL")
      }
    } catch (error) {
      console.error("Login error:", error)
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutApi()
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      setToken(null)
      setUser(null)
    } catch (error) {
      console.error("Logout error:", error)
    }
  }, [])

  const isAuthenticated = !!user && !!token

  return {
    user,
    token,
    isLoading,
    isAuthenticated,
    login,
    logout,
  }
}




