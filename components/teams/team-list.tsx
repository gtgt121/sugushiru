"use client"

import { Users, MoreVertical, Settings, Trash2, Plus } from "lucide-react"
import type { Team } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface TeamListProps {
  teams: Team[]
  onTeamClick: (team: Team) => void
  onTeamEdit: (id: string) => void
  onTeamDelete: (id: string) => void
  onCreateTeam: () => void
}

export function TeamList({ teams, onTeamClick, onTeamEdit, onTeamDelete, onCreateTeam }: TeamListProps) {
  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">チーム</h2>
          <p className="text-sm text-muted-foreground">{teams.length}個のチーム</p>
        </div>
        <Button onClick={onCreateTeam}>
          <Plus className="mr-2 h-4 w-4" />
          チームを作成
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {teams.map((team) => (
          <Card
            key={team.id}
            className="group cursor-pointer overflow-hidden transition-all hover:shadow-md"
            onClick={() => onTeamClick(team)}
          >
            <div className="flex items-start gap-4 p-6">
              <Avatar className="h-12 w-12">
                <AvatarFallback className="bg-primary text-primary-foreground">
                  {team.name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 overflow-hidden">
                <h3 className="truncate font-semibold text-foreground">{team.name}</h3>
                <p className="line-clamp-2 text-sm text-muted-foreground">{team.description}</p>

                <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                  <Users className="h-3 w-3" />
                  <span>メンバー管理</span>
                </div>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation()
                      onTeamEdit(team.id)
                    }}
                  >
                    <Settings className="mr-2 h-4 w-4" />
                    設定
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive"
                    onClick={(e) => {
                      e.stopPropagation()
                      onTeamDelete(team.id)
                    }}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    削除
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
