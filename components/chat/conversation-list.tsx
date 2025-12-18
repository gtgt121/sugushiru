"use client"

import { MessageSquare, Plus, MoreVertical, Trash2, Users, User } from "lucide-react"
import type { Conversation } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

interface ConversationListProps {
  conversations: Conversation[]
  activeConversationId?: string
  onConversationSelect: (id: string) => void
  onNewConversation: () => void
  onDeleteConversation: (id: string) => void
}

const formatDate = (date: Date) => {
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))

  if (days === 0) return "今日"
  if (days === 1) return "昨日"
  if (days < 7) return `${days}日前`
  return new Intl.DateTimeFormat("ja-JP", { month: "short", day: "numeric" }).format(date)
}

export function ConversationList({
  conversations,
  activeConversationId,
  onConversationSelect,
  onNewConversation,
  onDeleteConversation,
}: ConversationListProps) {
  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="flex-1">
        {conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <div className="mb-4 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 p-6">
              <MessageSquare className="h-10 w-10 text-primary" />
            </div>
            <p className="mb-1 text-sm font-medium text-foreground">まだ会話がありません</p>
            <p className="mb-4 text-xs text-muted-foreground">新しい会話を開始しましょう</p>
            <Button variant="outline" size="sm" className="border-border bg-background hover:bg-muted" onClick={onNewConversation}>
              <Plus className="mr-2 h-4 w-4" />
              新しい会話
            </Button>
          </div>
        ) : (
          <div className="space-y-1 p-2">
            {conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={cn(
                  "group relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 transition-all hover:bg-muted/50",
                  activeConversationId === conversation.id && "bg-gradient-to-r from-primary/10 to-accent/10 shadow-sm",
                )}
                onClick={() => onConversationSelect(conversation.id)}
              >
                <div
                  className={cn("rounded-lg p-2", conversation.chatType === "team" ? "bg-primary/20" : "bg-accent/20")}
                >
                  {conversation.chatType === "team" ? (
                    <Users className="h-4 w-4 text-primary" />
                  ) : (
                    <User className="h-4 w-4 text-accent" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{conversation.title}</p>
                  <div className="flex items-center gap-2">
                    <p className="text-xs text-muted-foreground">{formatDate(conversation.updatedAt)}</p>
                    {conversation.isShared && <span className="text-xs text-primary">共有中</span>}
                  </div>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="gradient-card border-gradient">
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteConversation(conversation.id)
                      }}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      削除
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
