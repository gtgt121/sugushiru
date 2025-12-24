"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Loader2, Sparkles } from "lucide-react"
import { AppLayout } from "@/components/app-layout"
import { DocumentView } from "@/components/documents/document-view"
import { ChatView } from "@/components/chat/chat-view"
import { TeamView } from "@/components/teams/team-view"
import { SearchView } from "@/components/search/search-view"
import { useAuth } from "@/hooks/use-auth"
import type { Document, Conversation } from "@/lib/types"

export default function HomePage() {
  const { user, isLoading: authLoading, isAuthenticated, login } = useAuth()
  const [activeView, setActiveView] = useState<"documents" | "chat" | "search" | "teams" | "settings">("documents")
  const [documents, setDocuments] = useState<Document[]>([])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [error, setError] = useState<string | null>(null)
  const [searchResultConversationId, setSearchResultConversationId] = useState<string | undefined>()
  const [searchResultMessageId, setSearchResultMessageId] = useState<string | undefined>()
  const [loadingDocuments, setLoadingDocuments] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (isAuthenticated && user) {
      loadDocuments()
    }
  }, [isAuthenticated, user])

  useEffect(() => {
    // URLパラメータからエラーを読み取る
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search)
      const errorParam = urlParams.get("error")
      const errorDetails = urlParams.get("details")

      if (errorParam) {
        let errorMessage = "認証エラーが発生しました。"
        if (errorDetails) {
          errorMessage += ` 詳細: ${decodeURIComponent(errorDetails)}`
        } else {
          switch (errorParam) {
            case "no_code":
              errorMessage = "認証コードが取得できませんでした。"
              break
            case "config_error":
              errorMessage = "WorkOSの設定に問題があります。"
              break
            case "auth_failed":
              errorMessage = "認証に失敗しました。"
              break
            case "server_error":
              errorMessage = "サーバーエラーが発生しました。"
              break
          }
        }
        setError(errorMessage)

        // URLからエラーパラメータを削除
        const newUrl = new URL(window.location.href)
        newUrl.searchParams.delete("error")
        newUrl.searchParams.delete("details")
        window.history.replaceState({}, "", newUrl.toString())
      }
    }
  }, [])

  const loadDocuments = async () => {
    if (!user?.id) return

    setLoadingDocuments(true)
    try {
      const response = await fetch(`/api/documents?userId=${user.id}`)
      if (!response.ok) {
        let errorMessage = "Failed to fetch documents"
        try {
          const errorData = await response.json()
          errorMessage = errorData.details || errorData.error || errorMessage
          console.error("Fetch documents error response:", errorData)
        } catch (e) {
          console.error("Failed to parse error response:", e)
        }
        throw new Error(errorMessage)
      }
      const data = await response.json()
      const docs = data.documents.map((doc: any) => ({
        ...doc,
        uploadedAt: doc.uploadedAt ? new Date(doc.uploadedAt) : new Date(),
      }))
      setDocuments(docs)
    } catch (error) {
      console.error("Error loading documents:", error)
      const errorMessage = error instanceof Error ? error.message : "資料の読み込みに失敗しました"
      
      // Firestore APIが有効になっていない場合のエラーメッセージを改善
      if (errorMessage.includes("Firestore API")) {
        setError(
          "Firestore APIが有効になっていません。\n" +
          "Google Cloud Consoleで以下のURLからFirestore APIを有効にしてください：\n" +
          "https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=okubo-test-481323"
        )
      } else {
        setError(errorMessage)
      }
    } finally {
      setLoadingDocuments(false)
    }
  }


  const handleDocumentClick = (doc: Document) => {
    console.log("Document clicked:", doc.name)
  }

  const handleDocumentDelete = async (id: string) => {
    try {
      // TODO: APIエンドポイントを作成して削除処理を実装
      setDocuments((prev) => prev.filter((d) => d.id !== id))
    } catch (error) {
      console.error("Error deleting document:", error)
      setError("資料の削除に失敗しました")
    }
  }

  const handleDocumentShare = (id: string) => {
    console.log("Share document:", id)
    // TODO: 共有機能を実装
  }

  const handleDocumentUpload = async (files: File[]) => {
    if (!user?.id) {
      setError("ログインが必要です")
      return
    }

    setUploading(true)
    setError(null)

    try {
      const formData = new FormData()
      files.forEach((file) => {
        formData.append("files", file)
      })
      formData.append("userId", user.id)
      formData.append("teamId", "default") // TODO: 選択されたチームIDを使用
      formData.append("department", "未設定") // TODO: ユーザーの部署情報を使用

      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        let errorMessage = "アップロードに失敗しました"
        try {
          const errorData = await response.json()
          errorMessage = errorData.details || errorData.error || errorMessage
          console.error("Upload error response:", errorData)
        } catch (e) {
          console.error("Failed to parse error response:", e)
        }
        throw new Error(errorMessage)
      }

      const data = await response.json()
      
      // アップロードされたドキュメントをリストに追加
      const newDocs = data.documents.map((doc: any) => ({
        ...doc,
        uploadedAt: new Date(doc.uploadedAt),
      }))
      setDocuments((prev) => [...newDocs, ...prev])
    } catch (error) {
      console.error("Error uploading files:", error)
      setError(error instanceof Error ? error.message : "アップロードに失敗しました")
    } finally {
      setUploading(false)
    }
  }

  const handleSearchResultClick = (result: any) => {
    console.log("Search result clicked:", result)
    setSearchResultConversationId(result.conversationId)
    setSearchResultMessageId(result.messageId)
    setActiveView("chat")
  }

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="w-full max-w-md space-y-8 px-4">
          <div className="text-center">
            <div className="mb-6 inline-block">
              <div className="relative h-24 w-24 mx-auto">
                {/* ダークモード用ロゴ */}
                <Image
                  src="/logo.png"
                  alt="スグシル"
                  fill
                  className="object-contain dark:block hidden"
                  priority
                />
                {/* ライトモード用ロゴ */}
                <Image
                  src="/logo-light.png"
                  alt="スグシル"
                  fill
                  className="object-contain dark:hidden block"
                  priority
                />
              </div>
            </div>
            <h1 className="mb-2 text-4xl font-bold tracking-tight text-foreground">スグシル</h1>
            <p className="text-balance text-muted-foreground">
              すぐに資料を共有し、すぐにAIに聞ける
              <br />
              チームコラボレーションの新しいカタチ
            </p>
          </div>
          <div className="space-y-4">
            {error && (
              <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
                {error}
              </div>
            )}
            <Button onClick={login} className="gradient-primary glow-primary w-full" size="lg">
              ログイン / サインアップ
            </Button>
            <p className="text-center text-sm text-muted-foreground">WorkOSによる安全な認証</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <AppLayout activeView={activeView} onViewChange={setActiveView}>
      {activeView === "documents" && (
        <>
          {error && (
            <div className="mx-4 mt-4 rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
              {error}
            </div>
          )}
          {uploading && (
            <div className="mx-4 mt-4 flex items-center gap-2 rounded-lg border border-primary/50 bg-primary/10 p-4 text-sm text-primary">
              <Loader2 className="h-4 w-4 animate-spin" />
              ファイルをアップロード中...
            </div>
          )}
          <DocumentView
            documents={documents}
            onDocumentClick={handleDocumentClick}
            onDocumentDelete={handleDocumentDelete}
            onDocumentShare={handleDocumentShare}
            onDocumentUpload={handleDocumentUpload}
          />
        </>
      )}
      {activeView === "chat" && (
        <ChatView
          availableDocuments={documents}
          initialConversationId={searchResultConversationId}
          initialMessageId={searchResultMessageId}
          onConversationOpened={() => {
            setSearchResultConversationId(undefined)
            setSearchResultMessageId(undefined)
          }}
        />
      )}
      {activeView === "search" && (
        <SearchView conversations={conversations} documents={documents} onResultClick={handleSearchResultClick} />
      )}
      {activeView === "teams" && <TeamView />}
      {activeView === "settings" && (
        <div className="flex h-full items-center justify-center">
          <div className="text-center">
            <div className="mb-4 inline-block rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 p-8">
              <Sparkles className="h-12 w-12 text-primary" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">設定</h2>
            <p className="text-sm text-muted-foreground">開発中...</p>
          </div>
        </div>
      )}
    </AppLayout>
  )
}
