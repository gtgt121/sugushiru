"use client";

import { useAuthStore } from "@/store/authStore";
import { useTeamStore } from "@/store/teamStore";
import { useThemeStore } from "@/store/themeStore";
import { Button } from "./ui/Button";
import {
  MessageSquare,
  FileText,
  Users,
  LogOut,
  ChevronDown,
  Moon,
  Sun,
} from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { useState } from "react";

interface SidebarProps {
  activePanel: "chat" | "documents" | "teams";
  setActivePanel: (panel: "chat" | "documents" | "teams") => void;
}

export function Sidebar({ activePanel, setActivePanel }: SidebarProps) {
  const { user, logout } = useAuthStore();
  const { teams, selectedTeam, setSelectedTeam } = useTeamStore();
  const { isDark, toggleTheme } = useThemeStore();
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);

  return (
    <div className="w-64 border-r border-border bg-[hsl(var(--sidebar-bg))] flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 relative">
              <Image
                src={isDark ? "/logo.png" : "/logo2.png"}
                alt="スグシル"
                width={40}
                height={40}
                className="object-contain"
                priority
              />
            </div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              スグシル
            </h1>
          </div>
          
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg hover:bg-accent transition-colors"
            aria-label="テーマ切り替え"
          >
            {isDark ? (
              <Sun className="w-5 h-5 text-yellow-500" />
            ) : (
              <Moon className="w-5 h-5 text-slate-700" />
            )}
          </button>
        </div>

        {/* Team Selector */}
        <div className="relative">
          <button
            onClick={() => setShowTeamDropdown(!showTeamDropdown)}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-background/50 hover:bg-accent transition-colors border border-border/50"
          >
            <span className="text-sm font-medium truncate">
              {selectedTeam?.name || "チームを選択"}
            </span>
            <ChevronDown className="w-4 h-4 flex-shrink-0" />
          </button>

          {showTeamDropdown && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-background border border-border rounded-lg shadow-xl z-50 max-h-48 overflow-auto">
              {teams.map((team) => (
                <button
                  key={team.id}
                  onClick={() => {
                    setSelectedTeam(team);
                    setShowTeamDropdown(false);
                  }}
                  className={cn(
                    "w-full px-3 py-2.5 text-sm text-left hover:bg-accent transition-colors",
                    selectedTeam?.id === team.id && "bg-accent font-medium"
                  )}
                >
                  {team.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 p-3 space-y-1">
        <button
          onClick={() => setActivePanel("chat")}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all font-medium",
            activePanel === "chat"
              ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg"
              : "hover:bg-accent"
          )}
        >
          <MessageSquare className="w-5 h-5" />
          <span>AIチャット</span>
        </button>

        <button
          onClick={() => setActivePanel("documents")}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all font-medium",
            activePanel === "documents"
              ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg"
              : "hover:bg-accent"
          )}
        >
          <FileText className="w-5 h-5" />
          <span>資料一覧</span>
        </button>

        <button
          onClick={() => setActivePanel("teams")}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all font-medium",
            activePanel === "teams"
              ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg"
              : "hover:bg-accent"
          )}
        >
          <Users className="w-5 h-5" />
          <span>チーム管理</span>
        </button>
      </div>

      {/* User Profile */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-md">
            <span className="text-sm font-bold text-white">
              {user?.firstName?.[0] || user?.email?.[0].toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {user?.firstName || user?.email}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {user?.email}
            </p>
          </div>
        </div>
        <Button
          onClick={logout}
          variant="ghost"
          size="sm"
          className="w-full justify-start hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600"
        >
          <LogOut className="w-4 h-4 mr-2" />
          ログアウト
        </Button>
      </div>
    </div>
  );
}
