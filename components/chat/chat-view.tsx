"use client"

import { useState, useEffect, useRef } from "react"
import type { Conversation, Message, Document, ChatType } from "@/lib/types"
import { ChatInterface } from "./chat-interface"
import { ConversationList } from "./conversation-list"
import { Button } from "@/components/ui/button"
import { Paperclip, Users, User } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

interface ChatViewProps {
  availableDocuments: Document[]
}

export function ChatView({ availableDocuments }: ChatViewProps) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string>()
  const [messages, setMessages] = useState<Message[]>([])
  const [selectedDocuments, setSelectedDocuments] = useState<Document[]>(availableDocuments)
  const [documentSelectOpen, setDocumentSelectOpen] = useState(false)
  const [chatType, setChatType] = useState<ChatType>("personal")
  const [isStreaming, setIsStreaming] = useState(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setSelectedDocuments(availableDocuments)
  }, [availableDocuments])

  // チャットタイプが変更された時に、アクティブな会話とメッセージをリセット
  useEffect(() => {
    setActiveConversationId(undefined)
    setMessages([])
    setIsStreaming(false)
    // 進行中のリクエストをキャンセル
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
  }, [chatType])

  // コンポーネントのアンマウント時にクリーンアップ
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [])

  const filteredConversations = conversations.filter((c) => c.chatType === chatType)

  const handleNewConversation = () => {
    const newConv: Conversation = {
      id: `conv${Date.now()}`,
      teamId: "team1",
      userId: "user1",
      title: chatType === "team" ? "新しいチーム会話" : "新しい個人会話",
      createdAt: new Date(),
      updatedAt: new Date(),
      documentIds: selectedDocuments.map((d) => d.id),
      chatType,
      isShared: chatType === "team",
    }
    setConversations((prev) => [newConv, ...prev])
    setActiveConversationId(newConv.id)
    setMessages([])
  }

  const handleConversationSelect = (id: string) => {
    setActiveConversationId(id)
    const mockMessages: Message[] = [
      {
        id: "msg1",
        conversationId: id,
        role: "user",
        content: "この資料のポイントを教えてください",
        timestamp: new Date(),
      },
      {
        id: "msg2",
        conversationId: id,
        role: "assistant",
        content:
          "資料を確認しました。主なポイントは以下の通りです：\n\n1. 2024年度の売上目標は前年比120%\n2. 新規事業への投資を強化\n3. DX推進による業務効率化",
        timestamp: new Date(),
      },
    ]
    setMessages(mockMessages)
  }

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id))
    if (activeConversationId === id) {
      setActiveConversationId(undefined)
      setMessages([])
    }
  }

  const handleSendMessage = async (content: string) => {
    // 既にストリーミング中の場合は無視
    if (isStreaming) {
      return
    }

    // 前のリクエストをキャンセル
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    // 新しいAbortControllerを作成
    const abortController = new AbortController()
    abortControllerRef.current = abortController

    const userMessage: Message = {
      id: `msg${Date.now()}`,
      conversationId: activeConversationId!,
      role: "user",
      content,
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])

    // AIメッセージのプレースホルダーを作成
    const aiMessageId = `msg${Date.now() + 1}`
    const aiMessage: Message = {
      id: aiMessageId,
      conversationId: activeConversationId!,
      role: "assistant",
      content: "",
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, aiMessage])
    setIsStreaming(true)

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId: activeConversationId,
          query: content,
          userId: "user1",
          documentIds: selectedDocuments.map((d) => d.id),
        }),
        signal: abortController.signal,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = errorData.details || errorData.error || `HTTP ${response.status}: ${response.statusText}`
        console.error("API error:", errorMessage)
        throw new Error(errorMessage)
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let fullAnswer = ""
      let buffer = ""

      if (reader) {
        try {
          while (true) {
            // キャンセルされた場合はループを抜ける
            if (abortController.signal.aborted) {
              break
            }

            const { done, value } = await reader.read()
            if (done) break

            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split("\n")
            
            // 最後の行は完全でない可能性があるので、バッファに残す
            buffer = lines.pop() || ""

            for (const line of lines) {
              const trimmedLine = line.trim()
              if (!trimmedLine) continue

              if (trimmedLine.startsWith("data: ")) {
                try {
                  const jsonStr = trimmedLine.slice(6)
                  if (jsonStr === "[DONE]") {
                    continue
                  }
                  const data = JSON.parse(jsonStr)
                  
                  if (data.event === "message" || data.event === "agent_message") {
                    if (data.answer) {
                      fullAnswer += data.answer
                      // チャンクが来た瞬間に即座に更新
                      setMessages((prev) =>
                        prev.map((msg) =>
                          msg.id === aiMessageId
                            ? { ...msg, content: fullAnswer }
                            : msg
                        )
                      )
                    }
                  } else if (data.event === "message_end") {
                    // メッセージ終了
                    break
                  }
                } catch (e) {
                  // JSON解析エラーは無視（不完全なデータの可能性）
                  console.debug("Failed to parse SSE data:", trimmedLine)
                }
              }
            }
          }
        } finally {
          reader.releaseLock()
        }
      }

      // 最終的なメッセージを確定
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === aiMessageId
            ? { ...msg, content: fullAnswer || "ご質問ありがとうございます。選択された資料を基に回答します..." }
            : msg
        )
      )
    } catch (error) {
      // AbortErrorの場合はエラーメッセージを表示しない
      if (error instanceof Error && error.name === "AbortError") {
        // キャンセルされた場合は、AIメッセージを削除
        setMessages((prev) => prev.filter((msg) => msg.id !== aiMessageId))
        return
      }

      console.error("Error sending message:", error)
      const errorMessage = error instanceof Error ? error.message : "不明なエラーが発生しました"
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === aiMessageId
            ? { ...msg, content: `申し訳ございません。エラーが発生しました: ${errorMessage}` }
            : msg
        )
      )
    } finally {
      setIsStreaming(false)
      abortControllerRef.current = null
    }
  }

  const handleRateMessage = (messageId: string, rating: number) => {
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, rating } : m)))
  }

  const handleDocumentSelectConfirm = () => {
    setDocumentSelectOpen(false)
  }

  const toggleDocumentSelection = (doc: Document) => {
    setSelectedDocuments((prev) => {
      const exists = prev.find((d) => d.id === doc.id)
      if (exists) {
        return prev.filter((d) => d.id !== doc.id)
      }
      return [...prev, doc]
    })
  }

  const selectAllDocuments = () => {
    setSelectedDocuments(availableDocuments)
  }

  const deselectAllDocuments = () => {
    setSelectedDocuments([])
  }

  return (
    <div className="flex h-full">
      <div className="w-80 border-r border-border bg-card/50 backdrop-blur-sm">
        <div className="border-b border-border p-4">
          <Tabs value={chatType} onValueChange={(v) => setChatType(v as ChatType)} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="personal" className="gap-2">
                <User className="h-4 w-4" />
                個人チャット
              </TabsTrigger>
              <TabsTrigger value="team" className="gap-2">
                <Users className="h-4 w-4" />
                チーム共有
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <ConversationList
          conversations={filteredConversations}
          activeConversationId={activeConversationId}
          onConversationSelect={handleConversationSelect}
          onNewConversation={handleNewConversation}
          onDeleteConversation={handleDeleteConversation}
        />
      </div>

      <div className="flex-1">
        {activeConversationId ? (
          <ChatInterface
            conversationId={activeConversationId}
            messages={messages}
            onSendMessage={handleSendMessage}
            onRateMessage={handleRateMessage}
            selectedDocuments={selectedDocuments}
            onDocumentSelect={() => setDocumentSelectOpen(true)}
            chatType={chatType}
            isStreaming={isStreaming}
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <div className="mb-6 inline-block rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 p-8">
                {chatType === "team" ? (
                  <Users className="h-16 w-16 text-primary" />
                ) : (
                  <User className="h-16 w-16 text-primary" />
                )}
              </div>
              <h3 className="mb-2 text-xl font-semibold text-foreground">
                {chatType === "team" ? "チーム共有チャット" : "個人チャット"}
              </h3>
              <p className="mb-6 text-sm text-muted-foreground">
                {chatType === "team"
                  ? "チームメンバー全員が閲覧・参加できる会話です"
                  : "あなただけのプライベートな会話です"}
              </p>
              <div className="flex flex-col gap-2">
                <Button onClick={handleNewConversation} className="gradient-primary glow-primary">
                  新しい会話を開始
                </Button>
                <Dialog open={documentSelectOpen} onOpenChange={setDocumentSelectOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="border-border bg-background hover:bg-muted">
                      <Paperclip className="mr-2 h-4 w-4" />
                      参照資料を管理
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="gradient-card max-w-2xl border-gradient">
                    <DialogHeader>
                      <DialogTitle className="text-foreground">参照資料を管理</DialogTitle>
                      <DialogDescription className="text-muted-foreground">
                        AIチャットで参照する資料を選択してください（デフォルト：全資料）
                      </DialogDescription>
                    </DialogHeader>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={selectAllDocuments}
                        className="border-border bg-background hover:bg-muted"
                      >
                        全て選択
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={deselectAllDocuments}
                        className="border-border bg-background hover:bg-muted"
                      >
                        全て解除
                      </Button>
                      <div className="ml-auto text-sm text-muted-foreground">
                        {selectedDocuments.length} / {availableDocuments.length} 件選択中
                      </div>
                    </div>
                    <div className="max-h-[400px] space-y-2 overflow-auto">
                      {availableDocuments.map((doc) => {
                        const isSelected = selectedDocuments.some((d) => d.id === doc.id)
                        return (
                          <div
                            key={doc.id}
                            className={cn(
                              "flex items-center gap-3 rounded-lg border p-3 transition-all hover:shadow-lg",
                              isSelected
                                ? "border-primary/50 bg-primary/5 shadow-primary/10"
                                : "border-border bg-card/50 hover:bg-muted/30",
                            )}
                          >
                            <Checkbox checked={isSelected} onCheckedChange={() => toggleDocumentSelection(doc)} />
                            <div className="flex-1">
                              <p className="text-sm font-medium text-foreground">{doc.name}</p>
                              <p className="text-xs text-muted-foreground">{doc.department}</p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setDocumentSelectOpen(false)}>
                        キャンセル
                      </Button>
                      <Button onClick={handleDocumentSelectConfirm} className="gradient-primary">
                        {selectedDocuments.length}件選択して確定
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
