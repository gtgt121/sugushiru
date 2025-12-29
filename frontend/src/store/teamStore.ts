import { create } from "zustand";

interface Team {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  memberCount: number;
}

interface TeamMember {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
  joinedAt: string;
  isPending?: boolean;
}

interface TeamState {
  teams: Team[];
  selectedTeam: Team | null;
  loading: boolean;
  members: TeamMember[];
  membersLoading: boolean;
  setTeams: (teams: Team[]) => void;
  setSelectedTeam: (team: Team | null) => void;
  fetchTeams: () => Promise<void>;
  createTeam: (name: string, description?: string) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;
  fetchMembers: (teamId: string) => Promise<void>;
  inviteMember: (teamId: string, email: string, role?: string) => Promise<void>;
  removeMember: (teamId: string, memberId: string) => Promise<void>;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const useTeamStore = create<TeamState>((set, get) => ({
  teams: [],
  selectedTeam: null,
  loading: false,
  members: [],
  membersLoading: false,

  setTeams: (teams) => set({ teams }),
  setSelectedTeam: (team) => set({ selectedTeam: team }),

  fetchTeams: async () => {
    set({ loading: true });
    try {
      const res = await fetch(`${API_URL}/api/teams`, {
        credentials: "include",
      });
      if (res.ok) {
        const teams = await res.json();
        set({ teams });
        // 自動的にチームを選択しない（ユーザーが明示的に選択するまで選択されない）
      }
    } catch (error) {
      console.error("Failed to fetch teams:", error);
    } finally {
      set({ loading: false });
    }
  },

  createTeam: async (name: string, description?: string) => {
    try {
      const res = await fetch(`${API_URL}/api/teams`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, description }),
      });
      if (res.ok) {
        const newTeam = await res.json();
        set((state) => ({ teams: [...state.teams, newTeam] }));
      }
    } catch (error) {
      console.error("Failed to create team:", error);
    }
  },

  deleteTeam: async (teamId: string) => {
    try {
      const res = await fetch(`${API_URL}/api/teams/${teamId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        // チーム一覧から削除
        set((state) => {
          const newTeams = state.teams.filter((t) => t.id !== teamId);
          // 削除されたチームが選択されていた場合、選択を解除
          if (state.selectedTeam?.id === teamId) {
            return { teams: newTeams, selectedTeam: null };
          }
          return { teams: newTeams };
        });
      } else {
        const error = await res.json();
        throw new Error(error.detail || "Failed to delete team");
      }
    } catch (error) {
      console.error("Failed to delete team:", error);
      throw error;
    }
  },

  fetchMembers: async (teamId: string) => {
    set({ membersLoading: true });
    try {
      const res = await fetch(`${API_URL}/api/teams/${teamId}/members`, {
        credentials: "include",
      });
      if (res.ok) {
        const members = await res.json();
        set({ members });
      }
    } catch (error) {
      console.error("Failed to fetch members:", error);
    } finally {
      set({ membersLoading: false });
    }
  },

  inviteMember: async (teamId: string, email: string, role: string = "member") => {
    try {
      const res = await fetch(`${API_URL}/api/teams/${teamId}/members/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, role }),
      });
      
      const responseData = await res.json();
      
      if (res.ok) {
        // メンバー一覧を再取得
        await get().fetchMembers(teamId);
        // チーム一覧も再取得してメンバー数を更新
        await get().fetchTeams();
        return responseData;
      } else {
        throw new Error(responseData.detail || responseData.message || "Failed to invite member");
      }
    } catch (error) {
      console.error("Failed to invite member:", error);
      throw error;
    }
  },

  removeMember: async (teamId: string, memberId: string) => {
    try {
      const res = await fetch(`${API_URL}/api/teams/${teamId}/members/${memberId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        // メンバー一覧を再取得
        await get().fetchMembers(teamId);
        // チーム一覧も再取得してメンバー数を更新
        await get().fetchTeams();
      } else {
        const error = await res.json();
        throw new Error(error.detail || "Failed to remove member");
      }
    } catch (error) {
      console.error("Failed to remove member:", error);
      throw error;
    }
  },
}));

