"use client";

import { useState, useEffect } from "react";
import { useTeamStore } from "@/store/teamStore";
import { useChatStore } from "@/store/chatStore";
import { useDocumentStore } from "@/store/documentStore";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { Users, Plus, Check, Loader2, UserPlus, X, Mail, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function TeamPanel() {
  const {
    teams,
    selectedTeam,
    setSelectedTeam,
    createTeam,
    deleteTeam,
    loading,
    members,
    membersLoading,
    fetchMembers,
    inviteMember,
    removeMember,
  } = useTeamStore();
  const { currentChatType } = useChatStore();
  const { viewType: documentViewType } = useDocumentStore();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamDescription, setNewTeamDescription] = useState("");
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [dialogTeam, setDialogTeam] = useState<typeof teams[0] | null>(null);

  useEffect(() => {
    if (dialogTeam) {
      fetchMembers(dialogTeam.id);
    }
  }, [dialogTeam, fetchMembers]);

  const handleCreateTeam = async () => {
    if (!newTeamName.trim()) return;
    await createTeam(newTeamName, newTeamDescription);
    setNewTeamName("");
    setNewTeamDescription("");
    setShowCreateForm(false);
  };

  const handleInviteMember = async () => {
    if (!inviteEmail.trim() || !dialogTeam) {
      alert("メールアドレスを入力してください");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(inviteEmail)) {
      alert("有効なメールアドレスを入力してください");
      return;
    }
    setInviting(true);
    try {
      console.log("Inviting member:", inviteEmail, "to team:", dialogTeam.id);
      await inviteMember(dialogTeam.id, inviteEmail);
      console.log("Member invited successfully");
      setInviteEmail("");
      setShowInviteForm(false);
      alert("メンバーを招待しました");
    } catch (error: any) {
      console.error("Failed to invite member:", error);
      alert(error.message || "メンバーの招待に失敗しました");
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!dialogTeam) return;
    if (!confirm("このメンバーを削除してもよろしいですか？")) return;
    try {
      await removeMember(dialogTeam.id, memberId);
    } catch (error: any) {
      alert(error.message || "メンバーの削除に失敗しました");
    }
  };

  const handleDeleteTeam = async (teamId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("このチームを削除してもよろしいですか？チームに関連するすべてのデータが削除されます。")) return;
    try {
      await deleteTeam(teamId);
      if (dialogTeam?.id === teamId) {
        setDialogTeam(null);
      }
    } catch (error: any) {
      alert(error.message || "チームの削除に失敗しました");
    }
  };

  const handleTeamClick = (team: typeof teams[0]) => {
    // チーム共有チャットまたは資料一覧のチームビューの場合は、メンバー管理ダイアログを開かずにチームを選択するだけ
    if (currentChatType === "team" || documentViewType === "team") {
      // 既に選択されているチームをクリックした場合は選択を解除
      if (selectedTeam?.id === team.id) {
        setSelectedTeam(null);
      } else {
        setSelectedTeam(team);
      }
      // メンバー管理ダイアログは開かない
      return;
    }
    
    // 通常の場合はメンバー管理ダイアログを開く
    // 既に選択されているチームをクリックした場合は選択を解除
    if (selectedTeam?.id === team.id) {
      setSelectedTeam(null);
      setDialogTeam(null);
    } else {
      setDialogTeam(team);
      setSelectedTeam(team);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-border bg-background/50 backdrop-blur-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold">チーム管理</h2>
          <Button onClick={() => setShowCreateForm(!showCreateForm)} size="sm">
            <Plus className="w-4 h-4" />
          </Button>
        </div>

        {showCreateForm && (
          <div className="bg-muted/50 rounded-lg p-3 space-y-2">
            <Input
              placeholder="チーム名"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              className="h-9"
            />
            <Input
              placeholder="説明（任意）"
              value={newTeamDescription}
              onChange={(e) => setNewTeamDescription(e.target.value)}
              className="h-9"
            />
            <div className="flex gap-2">
              <Button onClick={handleCreateTeam} size="sm" className="flex-1 h-8">
                作成
              </Button>
              <Button
                onClick={() => setShowCreateForm(false)}
                variant="ghost"
                size="sm"
                className="h-8"
              >
                キャンセル
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Team List */}
      <div className="flex-1 overflow-y-auto p-3">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/10 to-purple-600/10 flex items-center justify-center mb-3">
              <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
            </div>
            <p className="text-sm font-medium">読み込み中...</p>
          </div>
        ) : teams.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/10 to-purple-600/10 flex items-center justify-center mb-3">
              <Users className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">チームがありません</p>
            <p className="text-xs text-muted-foreground mt-1">
              新しいチームを作成しましょう
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {teams.map((team) => (
              <div
                key={team.id}
                className={cn(
                  "w-full p-4 rounded-xl transition-all border relative group",
                  selectedTeam?.id === team.id
                    ? "bg-gradient-to-r from-blue-500/10 to-purple-600/10 border-blue-500 shadow-md"
                    : "border-border hover:bg-accent/50"
                )}
              >
                <button
                  onClick={() => handleTeamClick(team)}
                  onDoubleClick={() => {
                    // ダブルクリックでメンバー管理ダイアログを開く（チーム共有チャットや資料一覧のチームビューの時でも）
                    setDialogTeam(team);
                  }}
                  className="w-full text-left"
                >
                  <div className="flex items-start gap-3 pr-8">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500/20 to-purple-600/20 flex items-center justify-center flex-shrink-0">
                      <Users className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-sm truncate">
                          {team.name}
                        </h3>
                        {selectedTeam?.id === team.id && (
                          <Check className="w-4 h-4 text-blue-500 flex-shrink-0" />
                        )}
                      </div>
                      {team.description && (
                        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                          {team.description}
                        </p>
                      )}
                      <div className="text-xs text-muted-foreground">
                        {team.memberCount} メンバー
                        {(currentChatType === "team" || documentViewType === "team") && (
                          <span className="ml-2 text-xs text-muted-foreground/70">
                            （ダブルクリックでメンバー管理）
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
                <Button
                  onClick={(e) => handleDeleteTeam(team.id, e)}
                  size="sm"
                  variant="ghost"
                  className="absolute top-4 right-4 h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Team Member Dialog */}
      {dialogTeam && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setDialogTeam(null)}>
          <div className="bg-background border border-border rounded-xl shadow-lg w-full max-w-md max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Dialog Header */}
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">{dialogTeam.name}</h2>
                {dialogTeam.description && (
                  <p className="text-sm text-muted-foreground mt-1">{dialogTeam.description}</p>
                )}
              </div>
              <Button
                onClick={() => setDialogTeam(null)}
                size="sm"
                variant="ghost"
                className="h-8 w-8 p-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Dialog Content */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold">メンバー管理</h3>
                <Button
                  onClick={() => setShowInviteForm(!showInviteForm)}
                  size="sm"
                  variant="ghost"
                >
                  <UserPlus className="w-4 h-4" />
                </Button>
              </div>

              {showInviteForm && (
                <div className="bg-muted/50 rounded-lg p-3 space-y-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="メールアドレス"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="h-9 flex-1"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleInviteMember();
                        }
                      }}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleInviteMember}
                      size="sm"
                      className="flex-1 h-8"
                      disabled={inviting}
                    >
                      {inviting ? (
                        <>
                          <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                          招待中...
                        </>
                      ) : (
                        "招待"
                      )}
                    </Button>
                    <Button
                      onClick={() => {
                        setShowInviteForm(false);
                        setInviteEmail("");
                      }}
                      variant="ghost"
                      size="sm"
                      className="h-8"
                    >
                      キャンセル
                    </Button>
                  </div>
                </div>
              )}

              {/* Members List */}
              <div className="space-y-2">
                {membersLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
                  </div>
                ) : members.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    メンバーがいません
                  </p>
                ) : (
                  members.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500/20 to-purple-600/20 flex items-center justify-center flex-shrink-0">
                            <Users className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium truncate">
                              {member.firstName || member.lastName
                                ? `${member.firstName || ""} ${member.lastName || ""}`.trim()
                                : member.email}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {member.email}
                            </p>
                          </div>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">
                            {member.role === "owner"
                              ? "オーナー"
                              : member.role === "admin"
                              ? "管理者"
                              : member.role === "viewer"
                              ? "閲覧者"
                              : "メンバー"}
                          </span>
                          {member.isPending && (
                            <span className="text-xs px-2 py-0.5 rounded bg-yellow-500/10 text-yellow-600 dark:text-yellow-400">
                              招待中
                            </span>
                          )}
                        </div>
                      </div>
                      <Button
                        onClick={() => handleRemoveMember(member.id)}
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

