"use client"

import { useState, useEffect, useRef } from "react"
import type { Conversation, Message, Document, ChatType } from "@/lib/types"
import { ChatInterface } from "./chat-interface"
import { ConversationList } from "./conversation-list"
import { SelectTeamDialog } from "./select-team-dialog"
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
import { useAuth } from "@/hooks/use-auth"

interface ChatViewProps {
  availableDocuments: Document[]
  initialConversationId?: string
  initialMessageId?: string
  onConversationOpened?: () => void
}

// 会話一覧のキャッシュ（チャットタイプごとに保持）
let globalConversationsCache: Map<ChatType, Conversation[]> = new Map()

export function ChatView({ availableDocuments, initialConversationId, initialMessageId, onConversationOpened }: ChatViewProps) {
  const { token, user } = useAuth()
  const [chatType, setChatType] = useState<ChatType>("personal")
  // キャッシュがあれば初期値として使用
  const cachedConversations = globalConversationsCache.get(chatType) || []
  const [conversations, setConversations] = useState<Conversation[]>(cachedConversations)
  const [activeConversationId, setActiveConversationId] = useState<string>()
  const [messages, setMessages] = useState<Message[]>([])
  const [selectedDocuments, setSelectedDocuments] = useState<Document[]>(availableDocuments)
  const [documentSelectOpen, setDocumentSelectOpen] = useState(false)
  const [selectTeamDialogOpen, setSelectTeamDialogOpen] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  // キャッシュがある場合はローディングをfalseに
  const [loadingConversations, setLoadingConversations] = useState(cachedConversations.length === 0)
  const abortControllerRef = useRef<AbortController | null>(null)
  const isFirstMessageRef = useRef<Record<string, boolean>>({})
  const scrollToMessageIdRef = useRef<string | undefined>(initialMessageId)

  useEffect(() => {
    setSelectedDocuments(availableDocuments)
  }, [availableDocuments])

  // 初期会話IDが設定されている場合、会話を開く
  useEffect(() => {
    if (initialConversationId && token && !activeConversationId) {
      // 会話のチャットタイプを確認
      const conversation = conversations.find((c) => c.id === initialConversationId)
      if (conversation) {
        // チャットタイプを設定
        setChatType(conversation.chatType)
        // 会話を選択
        handleConversationSelect(initialConversationId)
        // コールバックを呼び出し
        if (onConversationOpened) {
          onConversationOpened()
        }
      } else {
        // 会話が見つからない場合、会話一覧を取得してから開く
        const fetchAndOpen = async () => {
          try {
            // まず個人チャットとチーム共有チャットの両方を確認
            for (const type of ["personal", "team"] as ChatType[]) {
              const response = await fetch(`/api/conversations?chatType=${type}`, {
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              })
              if (response.ok) {
                const data = await response.json()
                const convs = (data.conversations || []).map((conv: any) => ({
                  ...conv,
                  createdAt: conv.createdAt instanceof Date ? conv.createdAt : new Date(conv.createdAt),
                  updatedAt: conv.updatedAt instanceof Date ? conv.updatedAt : new Date(conv.updatedAt),
                }))
                const found = convs.find((c: Conversation) => c.id === initialConversationId)
                if (found) {
                  setChatType(found.chatType)
                  setConversations(convs)
                  globalConversationsCache.set(found.chatType, convs)
                  handleConversationSelect(initialConversationId)
                  // コールバックを呼び出し
                  if (onConversationOpened) {
                    onConversationOpened()
                  }
                  break
                }
              }
            }
          } catch (error) {
            console.error("Error fetching conversation:", error)
          }
        }
        fetchAndOpen()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialConversationId, token, activeConversationId, conversations])

  // 会話一覧をFirebaseから取得
  useEffect(() => {
    if (!token) return

    // キャッシュにデータがある場合は即座に表示
    const cached = globalConversationsCache.get(chatType)
    if (cached && cached.length > 0) {
      setConversations(cached)
      setLoadingConversations(false)
    } else {
      // キャッシュがない場合はローディング状態を維持
      setLoadingConversations(true)
      setConversations([])
    }

    const fetchConversations = async () => {
      try {
        const response = await fetch(`/api/conversations?chatType=${chatType}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (response.ok) {
          const data = await response.json()
          console.log(`Fetched conversations for ${chatType}:`, data.conversations?.length || 0, "conversations")
          // 日付文字列をDateオブジェクトに変換
          const newConversations = (data.conversations || []).map((conv: any) => ({
            ...conv,
            createdAt: conv.createdAt instanceof Date ? conv.createdAt : new Date(conv.createdAt),
            updatedAt: conv.updatedAt instanceof Date ? conv.updatedAt : new Date(conv.updatedAt),
          }))
          
          console.log(`Processed conversations for ${chatType}:`, newConversations.length, "conversations", newConversations.map(c => ({ id: c.id, title: c.title, chatType: c.chatType, teamId: c.teamId })))
          
          // 常に会話一覧を更新（chatTypeが変更された場合も含む）
          setConversations(newConversations)
          // グローバルキャッシュを更新
          globalConversationsCache.set(chatType, newConversations)
          
          // activeConversationIdが設定されているが、新しい会話一覧に含まれていない場合、
          // activeConversationIdをクリア
          if (activeConversationId) {
            const exists = newConversations.some((c) => c.id === activeConversationId && c.chatType === chatType)
            if (!exists) {
              console.warn("Active conversation not found in updated list, clearing active conversation", {
                activeConversationId,
                chatType,
                conversationsCount: newConversations.length,
              })
              setActiveConversationId(undefined)
              setMessages([])
            }
          }
        } else {
          console.error("Failed to fetch conversations:", response.statusText)
          // エラー時はキャッシュがあればそのまま、なければ空配列
          if (!cached || cached.length === 0) {
            setConversations([])
          }
        }
      } catch (error) {
        console.error("Error fetching conversations:", error)
        // エラー時はキャッシュがあればそのまま、なければ空配列
        if (!cached || cached.length === 0) {
          setConversations([])
        }
      } finally {
        // API呼び出しが完了したらローディング状態を解除
        setLoadingConversations(false)
      }
    }

    // バックグラウンドでデータを取得
    fetchConversations()
  }, [token, chatType])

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

  // 会話一覧をチャットタイプでフィルタリング
  // 注意: APIから取得する際に既にchatTypeでフィルタリングされているが、
  // 念のためフィルタリングを実行
  const filteredConversations = conversations.filter((c) => c.chatType === chatType)

  // activeConversationIdが設定されているが、会話一覧に含まれていない場合、
  // 会話一覧を再取得する
  useEffect(() => {
    if (activeConversationId && token && !loadingConversations && conversations.length > 0) {
      const exists = conversations.some((c) => c.id === activeConversationId && c.chatType === chatType)
      if (!exists) {
        console.warn("Active conversation not found in list, clearing active conversation", {
          activeConversationId,
      chatType,
          conversationsCount: conversations.length,
          filteredCount: filteredConversations.length,
        })
        setActiveConversationId(undefined)
        setMessages([])
      }
    }
  }, [activeConversationId, conversations, filteredConversations, token, loadingConversations, chatType])

  const handleNewConversation = async (selectedTeamId?: string, teamName?: string) => {
    if (!token) return

    // チーム共有チャットの場合は、チーム選択が必要
    if (chatType === "team" && !selectedTeamId) {
      setSelectTeamDialogOpen(true)
      return
    }

    // チーム共有チャットの場合は、チーム名をタイトルに設定
    const title = chatType === "team" && teamName ? `${teamName} - チーム共有チャット` : chatType === "team" ? "新しいチーム会話" : "新しい個人会話"

    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          chatType,
          documentIds: selectedDocuments.map((d) => d.id),
          teamId: selectedTeamId || "",
        }),
      })

      if (response.ok) {
        const newConv = await response.json()
        // 日付文字列をDateオブジェクトに変換
        newConv.createdAt = new Date(newConv.createdAt)
        newConv.updatedAt = new Date(newConv.updatedAt)
        const updatedConversations = [newConv, ...conversations]
        setConversations(updatedConversations)
        
        // グローバルキャッシュも更新
        globalConversationsCache.set(chatType, updatedConversations)
        
    setActiveConversationId(newConv.id)
    setMessages([])
        isFirstMessageRef.current[newConv.id] = true
      } else {
        console.error("Failed to create conversation:", response.statusText)
      }
    } catch (error) {
      console.error("Error creating conversation:", error)
    }
  }

  const handleTeamSelect = (teamId: string, teamName: string) => {
    handleNewConversation(teamId, teamName)
  }

  // ConversationListから呼び出される用のラッパー関数
  const handleNewConversationClick = () => {
    handleNewConversation()
  }

  const handleConversationSelect = async (id: string) => {
    if (!token) return

    setActiveConversationId(id)
    setLoadingMessages(true)
    setMessages([])

    try {
      const response = await fetch(`/api/conversations/${id}/messages`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        const loadedMessages = (data.messages || []).map((msg: any) => ({
          ...msg,
          timestamp: msg.timestamp instanceof Date ? msg.timestamp : new Date(msg.timestamp),
        }))
        setMessages(loadedMessages)
        
        // 初期メッセージIDが設定されている場合、スクロール用のrefを設定
        if (initialMessageId && id === initialConversationId) {
          scrollToMessageIdRef.current = initialMessageId
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: response.statusText }))
        console.error("Failed to fetch messages:", {
          status: response.status,
          statusText: response.statusText,
        conversationId: id,
          error: errorData,
        })
        // 404エラーの場合、会話が存在しない可能性があるため、会話一覧を更新
        if (response.status === 404) {
          // 会話一覧を再取得
          const convResponse = await fetch(`/api/conversations?chatType=${chatType}`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          })
          if (convResponse.ok) {
            const convData = await convResponse.json()
            const updatedConversations = (convData.conversations || []).map((conv: any) => ({
              ...conv,
              createdAt: conv.createdAt instanceof Date ? conv.createdAt : new Date(conv.createdAt),
              updatedAt: conv.updatedAt instanceof Date ? conv.updatedAt : new Date(conv.updatedAt),
            }))
            setConversations(updatedConversations)
            globalConversationsCache.set(chatType, updatedConversations)
            // アクティブな会話をクリア
            setActiveConversationId(undefined)
            setMessages([])
          }
        } else {
          setMessages([])
        }
      }
    } catch (error) {
      console.error("Error fetching messages:", error)
      setMessages([])
    } finally {
      setLoadingMessages(false)
    }
  }

  const handleDeleteConversation = async (id: string) => {
    if (!token) return

    try {
      const response = await fetch(`/api/conversations/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        // Firebaseから削除成功
        const updatedConversations = conversations.filter((c) => c.id !== id)
        setConversations(updatedConversations)
        
        // グローバルキャッシュも更新
        globalConversationsCache.set(chatType, updatedConversations)
        
    if (activeConversationId === id) {
      setActiveConversationId(undefined)
      setMessages([])
    }
        delete isFirstMessageRef.current[id]
      } else {
        const error = await response.json().catch(() => ({}))
        console.error("Failed to delete conversation:", error)
        alert("会話の削除に失敗しました: " + (error.error || "Unknown error"))
      }
    } catch (error) {
      console.error("Error deleting conversation:", error)
      alert("会話の削除中にエラーが発生しました")
    }
  }

  // メッセージからタイトルを生成（最初の30文字）
  const generateTitleFromMessage = (content: string): string => {
    // 改行や空白を削除して、最初の30文字を取得
    const cleaned = content.replace(/\s+/g, " ").trim()
    if (cleaned.length <= 30) {
      return cleaned
    }
    return cleaned.substring(0, 30) + "..."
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

    // ユーザーメッセージをFirebaseに保存
    if (token && activeConversationId) {
      try {
        const isFirstMessage = isFirstMessageRef.current[activeConversationId]
        const currentConversation = conversations.find((c) => c.id === activeConversationId)
        
        let title: string | undefined = undefined
        if (isFirstMessage) {
          if (chatType === "team" && currentConversation) {
            // チーム共有チャットの場合、チーム名を保持してメッセージ内容を追加
            const messageTitle = generateTitleFromMessage(content)
            // 既にチーム名がタイトルに含まれている場合は、チーム名を抽出
            if (currentConversation.title.includes(" - チーム共有チャット")) {
              // チーム名部分を抽出（例: "チーム名 - チーム共有チャット"）
              const teamNameMatch = currentConversation.title.match(/^(.+?)\s*-\s*チーム共有チャット$/)
              if (teamNameMatch) {
                // チーム名とメッセージ内容を組み合わせ（例: "チーム名 - メッセージ内容"）
                title = `${teamNameMatch[1]} - ${messageTitle}`
              } else {
                // パターンが一致しない場合は、メッセージ内容のみ
                title = messageTitle
              }
            } else {
              // チーム名が含まれていない場合（既存の会話など）、メッセージ内容のみ
              title = messageTitle
            }
          } else {
            // 個人チャットの場合
            title = generateTitleFromMessage(content)
          }
        }

        await fetch(`/api/conversations/${activeConversationId}/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            role: "user",
            content,
            title,
          }),
        })

        // タイトルが更新された場合、会話一覧も更新
        if (title) {
          const updatedConversations = conversations.map((c) => 
            c.id === activeConversationId ? { ...c, title } : c
          )
          setConversations(updatedConversations)
          
          // グローバルキャッシュも更新
          globalConversationsCache.set(chatType, updatedConversations)
          isFirstMessageRef.current[activeConversationId] = false
        }
      } catch (error) {
        console.error("Failed to save user message:", error)
      }
    }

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

    // 現在の会話からDifyのconversation_idを取得
    const currentConversation = conversations.find((c) => c.id === activeConversationId)
    const difyConversationId = (currentConversation as any)?.difyConversationId || null

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId: activeConversationId,
          query: content,
          userId: user?.id || "user1",
          documentIds: selectedDocuments.map((d) => d.id),
          difyConversationId,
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
      let receivedDifyConversationId: string | null = null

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
                  
                  // Difyのconversation_idを取得
                  if (data.conversation_id && !receivedDifyConversationId) {
                    receivedDifyConversationId = data.conversation_id
                  }
                  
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

      // Difyのconversation_idをFirebaseに保存
      if (token && activeConversationId && receivedDifyConversationId) {
        try {
          await fetch(`/api/conversations/${activeConversationId}/dify-conversation-id`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              difyConversationId: receivedDifyConversationId,
            }),
          })

          // 会話一覧も更新
          setConversations((prev) =>
            prev.map((c) =>
              c.id === activeConversationId
                ? { ...c, difyConversationId: receivedDifyConversationId } as Conversation
                : c
            )
          )
        } catch (error) {
          console.error("Failed to save dify conversation id:", error)
        }
      }

      // 最終的なメッセージを確定
      const finalAnswer = fullAnswer || "ご質問ありがとうございます。選択された資料を基に回答します..."
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === aiMessageId
            ? { ...msg, content: finalAnswer }
            : msg
        )
      )

      // AIメッセージをFirebaseに保存
      if (token && activeConversationId) {
        try {
          await fetch(`/api/conversations/${activeConversationId}/messages`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              role: "assistant",
              content: finalAnswer,
            }),
          })
        } catch (error) {
          console.error("Failed to save AI message:", error)
        }
      }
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
          onNewConversation={handleNewConversationClick}
          onDeleteConversation={handleDeleteConversation}
          chatType={chatType}
          loading={loadingConversations}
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
            teamName={
              chatType === "team"
                ? (() => {
                    const currentConv = conversations.find((c) => c.id === activeConversationId)
                    if (currentConv?.title) {
                      // タイトルからチーム名を抽出（例: "チーム名 - チーム共有チャット" または "チーム名 - メッセージ内容"）
                      const match = currentConv.title.match(/^(.+?)\s*-\s*(?:チーム共有チャット|.+)$/)
                      return match ? match[1] : undefined
                    }
                    return undefined
                  })()
                : undefined
            }
            teamId={
              chatType === "team"
                ? (() => {
                    const currentConv = conversations.find((c) => c.id === activeConversationId)
                    return currentConv?.teamId || undefined
                  })()
                : undefined
            }
            loadingMessages={loadingMessages}
            scrollToMessageId={scrollToMessageIdRef.current}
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
                <Button onClick={handleNewConversationClick} className="gradient-primary glow-primary">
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

      <SelectTeamDialog
        open={selectTeamDialogOpen}
        onOpenChange={setSelectTeamDialogOpen}
        onSelect={handleTeamSelect}
      />
    </div>
  )
}
