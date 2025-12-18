"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Send, Paperclip, ThumbsUp, ThumbsDown, Copy, MoreVertical, Users, User } from "lucide-react"
import type { Message, Document, ChatType } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

interface ChatInterfaceProps {
  conversationId?: string
  messages: Message[]
  onSendMessage: (content: string) => void
  onRateMessage: (messageId: string, rating: number) => void
  selectedDocuments?: Document[]
  onDocumentSelect?: () => void
  chatType: ChatType
  isStreaming?: boolean
}

export function ChatInterface({
  conversationId,
  messages,
  onSendMessage,
  onRateMessage,
  selectedDocuments = [],
  onDocumentSelect,
  chatType,
  isStreaming = false,
}: ChatInterfaceProps) {
  const [input, setInput] = useState("")
  const [isComposing, setIsComposing] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    // スクロールを次のフレームで実行（DOM更新後）
    const scrollToBottom = () => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight
      }
    }

    const rafId = requestAnimationFrame(scrollToBottom)
    return () => cancelAnimationFrame(rafId)
  }, [messages, isStreaming])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (input.trim() && !isStreaming) {
      const messageContent = input.trim()
      setInput("")
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto"
      }
      onSendMessage(messageContent)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // IME入力中（変換確定中）は送信しない
    if (e.key === "Enter" && !e.shiftKey && !isComposing) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleCompositionStart = () => {
    setIsComposing(true)
  }

  const handleCompositionEnd = () => {
    setIsComposing(false)
  }

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value)
    e.target.style.height = "auto"
    e.target.style.height = `${e.target.scrollHeight}px`
  }

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch (error) {
      console.error("Failed to copy to clipboard:", error)
    }
  }

  const formatTimestamp = (date: Date) => {
    return new Intl.DateTimeFormat("ja-JP", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date)
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header with chat type indicator */}
      <div className="flex-shrink-0 border-b border-border bg-gradient-to-r from-card/80 to-card/50 px-6 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          {chatType === "team" ? (
            <>
              <div className="rounded-lg bg-primary/20 p-2">
                <Users className="h-4 w-4 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">チーム共有チャット</h3>
                <p className="text-xs text-muted-foreground">全メンバーが閲覧・参加可能</p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-lg bg-accent/20 p-2">
                <User className="h-4 w-4 text-accent" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">個人チャット</h3>
                <p className="text-xs text-muted-foreground">あなただけのプライベート会話</p>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex-shrink-0 border-b border-border bg-muted/20 px-6 py-3">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-medium text-foreground">参照中の資料</p>
          {onDocumentSelect && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onDocumentSelect}
              className="h-7 text-xs text-primary hover:text-primary hover:bg-primary/10"
            >
              <Paperclip className="mr-1 h-3 w-3" />
              管理
            </Button>
          )}
        </div>
        {selectedDocuments.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {selectedDocuments.map((doc) => (
              <Badge key={doc.id} variant="secondary" className="gap-2 bg-primary/10 text-foreground border-primary/20">
                <Paperclip className="h-3 w-3" />
                <span>{doc.name}</span>
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground italic">参照する資料が選択されていません</p>
        )}
      </div>

      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="max-w-md text-center">
              <div className="mb-4 inline-block rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 p-8">
                {chatType === "team" ? (
                  <Users className="h-12 w-12 text-primary" />
                ) : (
                  <User className="h-12 w-12 text-accent" />
                )}
              </div>
              <h3 className="mb-2 text-lg font-medium text-foreground">AIチャットへようこそ</h3>
              <p className="mb-4 text-sm text-muted-foreground">
                {chatType === "team"
                  ? "チームメンバーと一緒にAIに質問できます。資料をアップロードして始めましょう。"
                  : "資料をアップロードして、AIに質問してみましょう。資料の内容を基に正確な回答を提供します。"}
              </p>
              {onDocumentSelect && (
                <Button onClick={onDocumentSelect} variant="outline" className="border-border bg-background hover:bg-muted">
                  <Paperclip className="mr-2 h-4 w-4" />
                  資料を選択
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((message) => (
              <div key={message.id} className={cn("flex gap-4", message.role === "user" ? "justify-end" : "")}>
                {message.role === "assistant" && (
                  <Avatar className="h-8 w-8 ring-2 ring-primary/20">
                    <AvatarFallback className="gradient-primary text-primary-foreground">AI</AvatarFallback>
                  </Avatar>
                )}

                <div className={cn("flex max-w-[70%] flex-col gap-2", message.role === "user" ? "items-end" : "")}>
                  <div
                    className={cn(
                      "rounded-2xl px-4 py-3 shadow-sm",
                      message.role === "user"
                        ? "gradient-primary text-primary-foreground shadow-primary/20"
                        : "bg-card border border-border text-foreground",
                    )}
                  >
                    {message.role === "assistant" && !message.content && isStreaming && message.id === messages[messages.length - 1]?.id ? (
                      <div className="flex items-center gap-2 py-1">
                        <div className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                        <div className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                        <div className="h-2 w-2 animate-bounce rounded-full bg-primary" />
                      </div>
                    ) : (
                      <div className="text-sm leading-relaxed prose prose-sm dark:prose-invert max-w-none">
                        {message.role === "assistant" ? (
                          <>
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                                strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                                em: ({ children }) => <em className="italic">{children}</em>,
                                ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>,
                                ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>,
                                li: ({ children }) => <li className="ml-4">{children}</li>,
                                code: ({ children, className }) => {
                                  const isInline = !className
                                  return isInline ? (
                                    <code className="bg-muted px-1 py-0.5 rounded text-xs font-mono">{children}</code>
                                  ) : (
                                    <code className={className}>{children}</code>
                                  )
                                },
                                pre: ({ children }) => (
                                  <pre className="bg-muted p-3 rounded-lg overflow-x-auto mb-2">
                                    {children}
                                  </pre>
                                ),
                                blockquote: ({ children }) => (
                                  <blockquote className="border-l-4 border-primary/50 pl-4 italic my-2">
                                    {children}
                                  </blockquote>
                                ),
                                h1: ({ children }) => <h1 className="text-lg font-bold mb-2 mt-4 first:mt-0">{children}</h1>,
                                h2: ({ children }) => <h2 className="text-base font-bold mb-2 mt-4 first:mt-0">{children}</h2>,
                                h3: ({ children }) => <h3 className="text-sm font-bold mb-2 mt-4 first:mt-0">{children}</h3>,
                                a: ({ children, href }) => (
                                  <a href={href} className="text-primary underline hover:text-primary/80" target="_blank" rel="noopener noreferrer">
                                    {children}
                                  </a>
                                ),
                              }}
                            >
                              {message.content}
                            </ReactMarkdown>
                            {isStreaming && message.id === messages[messages.length - 1]?.id && message.content && (
                              <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-primary" />
                            )}
                          </>
                        ) : (
                          <div className="whitespace-pre-wrap">
                            {message.content}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{formatTimestamp(message.timestamp)}</span>

                    {message.role === "assistant" && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => onRateMessage(message.id, 1)}
                        >
                          <ThumbsUp
                            className={cn(
                              "h-3 w-3",
                              message.rating === 1 ? "fill-primary text-primary" : "text-muted-foreground",
                            )}
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => onRateMessage(message.id, -1)}
                        >
                          <ThumbsDown
                            className={cn(
                              "h-3 w-3",
                              message.rating === -1 ? "fill-destructive text-destructive" : "text-muted-foreground",
                            )}
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => copyToClipboard(message.content)}
                        >
                          <Copy className="h-3 w-3 text-muted-foreground" />
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-6 w-6">
                              <MoreVertical className="h-3 w-3 text-muted-foreground" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="gradient-card border-gradient">
                            <DropdownMenuItem className="text-foreground">Markdownでエクスポート</DropdownMenuItem>
                            <DropdownMenuItem className="text-foreground">PDFでエクスポート</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )}
                  </div>
                </div>

                {message.role === "user" && (
                  <Avatar className="h-8 w-8 ring-2 ring-primary/20">
                    <AvatarFallback className="bg-muted text-foreground">U</AvatarFallback>
                  </Avatar>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Input Area - Fixed at bottom */}
      <div className="flex-shrink-0 border-t border-border bg-card px-6 py-4">
        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            onCompositionStart={handleCompositionStart}
            onCompositionEnd={handleCompositionEnd}
            placeholder="メッセージを入力..."
            className="min-h-[44px] max-h-[200px] resize-none border border-border bg-background text-foreground placeholder:text-muted-foreground"
            rows={1}
          />
          <Button
            type="submit"
            disabled={!input.trim() || isStreaming}
            size="icon"
            className="gradient-primary glow-primary h-[44px] w-[44px]"
          >
            <Send className="h-5 w-5" />
          </Button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">
          Shift + Enter で改行、Enter で送信。
          {chatType === "team"
            ? "チーム全員がこの会話を見ることができます。"
            : `${selectedDocuments.length}件の資料を参照しています。`}
        </p>
      </div>
    </div>
  )
}
