"use client"

import { useState, useEffect } from "react"
import type { Team, TeamMember, UserRole } from "@/lib/types"
import { TeamList } from "./team-list"
import { TeamMembers } from "./team-members"
import { InviteMemberDialog } from "./invite-member-dialog"
import { CreateTeamDialog } from "./create-team-dialog"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"

// チーム一覧のキャッシュ（コンポーネント外で保持して、ページ遷移後も保持）
let globalTeamsCache: Team[] | null = null

export function TeamView() {
  const { token } = useAuth()
  // キャッシュがあれば初期値として使用
  const [teams, setTeams] = useState<Team[]>(globalTeamsCache || [])
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null)
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [createTeamDialogOpen, setCreateTeamDialogOpen] = useState(false)
  // キャッシュがある場合はローディングをfalseに
  const [loading, setLoading] = useState(!globalTeamsCache || globalTeamsCache.length === 0)
  const [loadingMembers, setLoadingMembers] = useState(false)
  // チームメンバーのキャッシュ（チームIDをキーとして保存）
  const [membersCache, setMembersCache] = useState<Map<string, TeamMember[]>>(new Map())

  // チーム一覧を取得
  useEffect(() => {
    if (!token) return

    // グローバルキャッシュにデータがある場合は即座に表示
    if (globalTeamsCache && globalTeamsCache.length > 0) {
      setTeams(globalTeamsCache)
      setLoading(false)
    }

    const fetchTeams = async () => {
      try {
        const response = await fetch("/api/teams", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (response.ok) {
          const data = await response.json()
          const newTeams = data.teams || []
          
          // データが変更されていた場合のみ更新
          const hasChanged = !globalTeamsCache || 
            globalTeamsCache.length !== newTeams.length ||
            globalTeamsCache.some((team, index) => {
              const newTeam = newTeams[index]
              return !newTeam || team.id !== newTeam.id || team.name !== newTeam.name
            })
          
          if (hasChanged || !globalTeamsCache) {
            setTeams(newTeams)
            // グローバルキャッシュを更新
            globalTeamsCache = newTeams
          }
        } else {
          console.error("Failed to fetch teams:", response.statusText)
          // エラー時はキャッシュがあればそのまま
          if (!globalTeamsCache || globalTeamsCache.length === 0) {
            setTeams([])
          }
        }
      } catch (error) {
        console.error("Error fetching teams:", error)
        // エラー時はキャッシュがあればそのまま
        if (!globalTeamsCache || globalTeamsCache.length === 0) {
          setTeams([])
        }
      } finally {
        setLoading(false)
      }
    }

    fetchTeams()
  }, [token])

  const handleTeamClick = async (team: Team) => {
    setSelectedTeam(team)
    
    if (!token) {
      setTeamMembers([])
      return
    }

    // キャッシュにデータがある場合は即座に表示
    const cachedMembers = membersCache.get(team.id)
    if (cachedMembers) {
      setTeamMembers(cachedMembers)
      setLoadingMembers(false)
    } else {
      // キャッシュにない場合のみローディングを表示
      setTeamMembers([])
      setLoadingMembers(true)
    }

    // バックグラウンドで最新データを取得
    try {
      const response = await fetch(`/api/teams/${team.id}/members`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        const newMembers = data.members || []
        
        // キャッシュを更新
        setMembersCache((prev) => {
          const newCache = new Map(prev)
          newCache.set(team.id, newMembers)
          return newCache
        })
        
        // データが変更されていた場合のみ更新
        const hasChanged = !cachedMembers || 
          cachedMembers.length !== newMembers.length ||
          cachedMembers.some((member, index) => {
            const newMember = newMembers[index]
            return !newMember || 
              member.userId !== newMember.userId ||
              member.role !== newMember.role ||
              member.email !== newMember.email
          })
        
        if (hasChanged) {
          setTeamMembers(newMembers)
        }
      } else {
        console.error("Failed to fetch team members:", response.statusText)
        // エラー時はキャッシュがあればそのまま、なければ空配列
        if (!cachedMembers) {
          setTeamMembers([])
        }
      }
    } catch (error) {
      console.error("Error fetching team members:", error)
      // エラー時はキャッシュがあればそのまま、なければ空配列
      if (!cachedMembers) {
        setTeamMembers([])
      }
    } finally {
      setLoadingMembers(false)
    }
  }

  const handleBackToList = () => {
    setSelectedTeam(null)
    setTeamMembers([])
    setLoadingMembers(false)
  }

  const handleCreateTeam = async (data: { name: string; description: string }) => {
    if (!token) return

    try {
      const response = await fetch("/api/teams", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      })

      if (response.ok) {
        const newTeam = await response.json()
        const updatedTeams = [...teams, newTeam]
        setTeams(updatedTeams)
        
        // グローバルキャッシュも更新
        globalTeamsCache = updatedTeams
        
        setCreateTeamDialogOpen(false)
      } else {
        const error = await response.json()
        console.error("Failed to create team:", error)
        alert("チームの作成に失敗しました: " + (error.error || "Unknown error"))
      }
    } catch (error) {
      console.error("Error creating team:", error)
      alert("チームの作成中にエラーが発生しました")
    }
  }

  const handleTeamEdit = (id: string) => {
    console.log("[v0] Edit team:", id)
  }

  const handleTeamDelete = async (id: string) => {
    if (!token) return

    if (!confirm("このチームを削除してもよろしいですか？この操作は取り消せません。")) {
      return
    }

    try {
      const response = await fetch(`/api/teams/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        // 削除成功: ローカルのstateからも削除
        const updatedTeams = teams.filter((t) => t.id !== id)
        setTeams(updatedTeams)
        
        // グローバルキャッシュも更新
        globalTeamsCache = updatedTeams
        
        // メンバーキャッシュからも削除
        setMembersCache((prev) => {
          const newCache = new Map(prev)
          newCache.delete(id)
          return newCache
        })
        
        // 選択中のチームが削除された場合、リストに戻る
        if (selectedTeam?.id === id) {
          setSelectedTeam(null)
          setTeamMembers([])
        }
      } else {
        const error = await response.json()
        console.error("Failed to delete team:", error)
        alert("チームの削除に失敗しました: " + (error.error || "Unknown error"))
      }
    } catch (error) {
      console.error("Error deleting team:", error)
      alert("チームの削除中にエラーが発生しました")
    }
  }

  const handleInviteMember = async (data: {
    email: string
    role: UserRole
    position: string
    department: string
  }) => {
    if (!token || !selectedTeam) return

    try {
      const response = await fetch(`/api/teams/${selectedTeam.id}/members`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      })

      if (response.ok) {
        const newMember = await response.json()
        const updatedMembers = [...teamMembers, newMember]
        setTeamMembers(updatedMembers)
        
        // キャッシュも更新
        if (selectedTeam) {
          setMembersCache((prev) => {
            const newCache = new Map(prev)
            newCache.set(selectedTeam.id, updatedMembers)
            return newCache
          })
        }
        
        setInviteDialogOpen(false)
      } else {
        const error = await response.json()
        console.error("Failed to invite member:", error)
        alert("メンバーの招待に失敗しました: " + (error.error || "Unknown error"))
      }
    } catch (error) {
      console.error("Error inviting member:", error)
      alert("メンバーの招待中にエラーが発生しました")
    }
  }

  const handleUpdateMemberRole = async (userId: string, role: UserRole) => {
    if (!token || !selectedTeam) return

    try {
      const response = await fetch(`/api/teams/${selectedTeam.id}/members/${userId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role }),
      })

      if (response.ok) {
        const updatedMember = await response.json()
        const updatedMembers = teamMembers.map((m) => (m.userId === userId ? updatedMember : m))
        setTeamMembers(updatedMembers)
        
        // キャッシュも更新
        if (selectedTeam) {
          setMembersCache((prev) => {
            const newCache = new Map(prev)
            newCache.set(selectedTeam.id, updatedMembers)
            return newCache
          })
        }
      } else {
        const error = await response.json()
        console.error("Failed to update member role:", error)
        alert("メンバー権限の更新に失敗しました: " + (error.error || "Unknown error"))
      }
    } catch (error) {
      console.error("Error updating member role:", error)
      alert("メンバー権限の更新中にエラーが発生しました")
    }
  }

  const handleRemoveMember = async (userId: string) => {
    if (!token || !selectedTeam) return

    if (!confirm("このメンバーを削除してもよろしいですか？")) {
      return
    }

    try {
      const response = await fetch(`/api/teams/${selectedTeam.id}/members/${userId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const updatedMembers = teamMembers.filter((m) => m.userId !== userId)
        setTeamMembers(updatedMembers)
        
        // キャッシュも更新
        if (selectedTeam) {
          setMembersCache((prev) => {
            const newCache = new Map(prev)
            newCache.set(selectedTeam.id, updatedMembers)
            return newCache
          })
        }
      } else {
        const error = await response.json()
        console.error("Failed to remove member:", error)
        alert("メンバーの削除に失敗しました: " + (error.error || "Unknown error"))
      }
    } catch (error) {
      console.error("Error removing member:", error)
      alert("メンバーの削除中にエラーが発生しました")
    }
  }

  return (
    <div className="h-full">
      {selectedTeam ? (
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-4 border-b border-border px-6 py-4">
            <Button variant="ghost" size="icon" onClick={handleBackToList}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h2 className="text-xl font-bold text-foreground">{selectedTeam.name}</h2>
              <p className="text-sm text-muted-foreground">{selectedTeam.description}</p>
            </div>
          </div>

          <TeamMembers
            members={teamMembers}
            loading={loadingMembers}
            onInviteMember={() => setInviteDialogOpen(true)}
            onUpdateMemberRole={handleUpdateMemberRole}
            onRemoveMember={handleRemoveMember}
          />
        </div>
      ) : (
        <TeamList
          teams={teams}
          loading={loading}
          onTeamClick={handleTeamClick}
          onTeamEdit={handleTeamEdit}
          onTeamDelete={handleTeamDelete}
          onCreateTeam={() => setCreateTeamDialogOpen(true)}
        />
      )}

      <InviteMemberDialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen} onInvite={handleInviteMember} />

      <CreateTeamDialog
        open={createTeamDialogOpen}
        onOpenChange={setCreateTeamDialogOpen}
        onCreate={handleCreateTeam}
      />
    </div>
  )
}
