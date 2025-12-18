"use client"

import { useEffect, useState } from "react"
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

  useEffect(() => {
    if (isAuthenticated) {
      loadMockData()
    }
  }, [isAuthenticated])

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

  const loadMockData = () => {
    const mockConversations: Conversation[] = [
      {
        id: "conv1",
        teamId: "team1",
        userId: "user1",
        title: "2024年度事業計画について",
        createdAt: new Date("2024-01-15"),
        updatedAt: new Date("2024-01-15"),
        documentIds: ["1"],
        chatType: "team",
        isShared: true,
      },
      {
        id: "conv2",
        teamId: "team1",
        userId: "user1",
        title: "Q1売上データの分析",
        createdAt: new Date("2024-02-01"),
        updatedAt: new Date("2024-02-01"),
        documentIds: ["2"],
        chatType: "personal",
        isShared: false,
      },
    ]
    setConversations(mockConversations)

    const mockDocs: Document[] = [
      {
        id: "1",
        teamId: "team1",
        name: "2024年度事業計画.pdf",
        type: "pdf",
        size: 2457600,
        storageUrl: "",
        uploadedBy: "user1",
        uploadedAt: new Date("2024-01-15"),
        tags: ["事業計画", "2024年度"],
        department: "経営企画部",
        sharedWith: [],
      },
      {
        id: "2",
        teamId: "team1",
        name: "売上データ_Q1.xlsx",
        type: "excel",
        size: 524288,
        storageUrl: "",
        uploadedBy: "user2",
        uploadedAt: new Date("2024-02-01"),
        tags: ["売上", "Q1"],
        department: "営業部",
        sharedWith: [],
      },
      {
        id: "3",
        teamId: "team1",
        name: "製品プレゼン資料.pptx",
        type: "powerpoint",
        size: 8388608,
        storageUrl: "",
        uploadedBy: "user3",
        uploadedAt: new Date("2024-02-10"),
        tags: ["プレゼン", "製品"],
        department: "マーケティング部",
        sharedWith: [],
      },
    ]
    setDocuments(mockDocs)
  }


  const handleDocumentClick = (doc: Document) => {
    console.log("Document clicked:", doc.name)
  }

  const handleDocumentDelete = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id))
  }

  const handleDocumentShare = (id: string) => {
    console.log("Share document:", id)
  }

  const handleDocumentUpload = (files: File[]) => {
    console.log(
      "Uploading files:",
      files.map((f) => f.name),
    )
  }

  const handleSearchResultClick = (result: any) => {
    console.log("Search result clicked:", result)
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
            <div className="mb-6 inline-block rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 p-8">
              <Sparkles className="h-16 w-16 text-primary" />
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
        <DocumentView
          documents={documents}
          onDocumentClick={handleDocumentClick}
          onDocumentDelete={handleDocumentDelete}
          onDocumentShare={handleDocumentShare}
          onDocumentUpload={handleDocumentUpload}
        />
      )}
      {activeView === "chat" && <ChatView availableDocuments={documents} />}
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
