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

export function TeamView() {
  const { token } = useAuth()
  const [teams, setTeams] = useState<Team[]>([])
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null)
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [createTeamDialogOpen, setCreateTeamDialogOpen] = useState(false)
  const [loading, setLoading] = useState(true)

  // チーム一覧を取得
  useEffect(() => {
    if (!token) return

    const fetchTeams = async () => {
      try {
        const response = await fetch("/api/teams", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (response.ok) {
          const data = await response.json()
          setTeams(data.teams || [])
        } else {
          console.error("Failed to fetch teams:", response.statusText)
        }
      } catch (error) {
        console.error("Error fetching teams:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchTeams()
  }, [token])

  const handleTeamClick = async (team: Team) => {
    setSelectedTeam(team)
    
    if (!token) return

    try {
      const response = await fetch(`/api/teams/${team.id}/members`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        setTeamMembers(data.members || [])
      } else {
        console.error("Failed to fetch team members:", response.statusText)
        setTeamMembers([])
      }
    } catch (error) {
      console.error("Error fetching team members:", error)
      setTeamMembers([])
    }
  }

  const handleBackToList = () => {
    setSelectedTeam(null)
    setTeamMembers([])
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
        setTeams((prev) => [...prev, newTeam])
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

  const handleTeamDelete = (id: string) => {
    setTeams((prev) => prev.filter((t) => t.id !== id))
    console.log("[v0] Team deleted:", id)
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
        setTeamMembers((prev) => [...prev, newMember])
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
        setTeamMembers((prev) =>
          prev.map((m) => (m.userId === userId ? updatedMember : m)),
        )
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
        setTeamMembers((prev) => prev.filter((m) => m.userId !== userId))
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
            onInviteMember={() => setInviteDialogOpen(true)}
            onUpdateMemberRole={handleUpdateMemberRole}
            onRemoveMember={handleRemoveMember}
          />
        </div>
      ) : (
        <TeamList
          teams={teams}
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
