"use client"

import { Mail, MoreVertical, Crown, Shield, UserIcon, Eye, Trash2 } from "lucide-react"
import type { TeamMember, UserRole } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

interface TeamMembersProps {
  members: TeamMember[]
  loading?: boolean
  onInviteMember: () => void
  onUpdateMemberRole: (userId: string, role: UserRole) => void
  onRemoveMember: (userId: string) => void
}

const roleIcons: Record<UserRole, typeof Crown> = {
  owner: Crown,
  admin: Shield,
  member: UserIcon,
  guest: Eye,
}

const roleLabels: Record<UserRole, string> = {
  owner: "オーナー",
  admin: "管理者",
  member: "メンバー",
  guest: "ゲスト",
}

const roleColors: Record<UserRole, string> = {
  owner: "bg-yellow-500/10 text-yellow-500",
  admin: "bg-blue-500/10 text-blue-500",
  member: "bg-green-500/10 text-green-500",
  guest: "bg-gray-500/10 text-gray-500",
}

export function TeamMembers({ members, loading = false, onInviteMember, onUpdateMemberRole, onRemoveMember }: TeamMembersProps) {
  const formatDate = (date: Date | string) => {
    const dateObj = typeof date === "string" ? new Date(date) : date
    if (isNaN(dateObj.getTime())) {
      return "不明"
    }
    return new Intl.DateTimeFormat("ja-JP", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(dateObj)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h3 className="text-lg font-semibold text-foreground">メンバー</h3>
          <p className="text-sm text-muted-foreground">{members.length}名</p>
        </div>
        <Button onClick={onInviteMember}>
          <Mail className="mr-2 h-4 w-4" />
          メンバーを招待
        </Button>
      </div>

      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="divide-y divide-border">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 px-6 py-4">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-5 w-32" />
                    <Skeleton className="h-5 w-20" />
                  </div>
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-64" />
                </div>
                <Skeleton className="h-8 w-8 rounded" />
              </div>
            ))}
          </div>
        ) : members.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <UserIcon className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold text-foreground">メンバーがいません</h3>
            <p className="mb-4 text-sm text-muted-foreground">メンバーを招待してチームを始めましょう</p>
            <Button onClick={onInviteMember}>
              <Mail className="mr-2 h-4 w-4" />
              メンバーを招待
            </Button>
          </div>
        ) : (
        <div className="divide-y divide-border">
          {members.map((member) => {
            const RoleIcon = roleIcons[member.role]
            return (
              <div key={member.userId} className="flex items-center gap-4 px-6 py-4 hover:bg-muted/50">
                <Avatar className="h-10 w-10">
                  <AvatarFallback>{member.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>

                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-foreground">{member.name}</p>
                    <Badge variant="secondary" className={cn("gap-1", roleColors[member.role])}>
                      <RoleIcon className="h-3 w-3" />
                      {roleLabels[member.role]}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{member.email}</p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{member.position}</span>
                    <span>•</span>
                    <span>{member.department}</span>
                    <span>•</span>
                    <span>参加: {formatDate(member.joinedAt)}</span>
                  </div>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>役割を変更</DropdownMenuLabel>
                    <DropdownMenuItem onClick={() => onUpdateMemberRole(member.userId, "admin")}>
                      <Shield className="mr-2 h-4 w-4" />
                      管理者
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onUpdateMemberRole(member.userId, "member")}>
                      <UserIcon className="mr-2 h-4 w-4" />
                      メンバー
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onUpdateMemberRole(member.userId, "guest")}>
                      <Eye className="mr-2 h-4 w-4" />
                      ゲスト
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive" onClick={() => onRemoveMember(member.userId)}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      削除
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )
          })}
        </div>
        )}
      </div>
    </div>
  )
}
