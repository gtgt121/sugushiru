"use client";

import { useEffect, useState, useRef } from "react";
import { useTeamStore } from "@/store/teamStore";
import { useDocumentStore } from "@/store/documentStore";
import { useChatStore } from "@/store/chatStore";
import { useThemeStore } from "@/store/themeStore";
import { useAuthStore } from "@/store/authStore";
import { ChatPanel } from "./ChatPanel";
import { DocumentPanel } from "./DocumentPanel";
import { TeamPanel } from "./TeamPanel";
import { Button } from "./ui/Button";
import { Moon, Sun, ChevronLeft, ChevronRight, Bell, User, Settings, LogOut, X } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export function MainDashboard() {
  const { selectedTeam, fetchTeams } = useTeamStore();
  const { fetchDocuments } = useDocumentStore();
  const { fetchConversations } = useChatStore();
  const { isDark, toggleTheme } = useThemeStore();
  const { user, logout } = useAuthStore();
  const [teamPanelOpen, setTeamPanelOpen] = useState(true);
  const [documentPanelOpen, setDocumentPanelOpen] = useState(true);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchTeams();
  }, [fetchTeams]);

  useEffect(() => {
    // ユーザー情報を取得
    if (!user) {
      useAuthStore.getState().checkAuth();
    }
  }, [user]);

  useEffect(() => {
    if (selectedTeam) {
      // チームが選択されている場合のみ、会話を取得
      // 資料はDocumentPanel内でビュータイプに応じて取得される
      fetchConversations(selectedTeam.id, "team").catch((error) => {
        console.error("Failed to fetch conversations:", error);
      });
    }
    // チームが選択されていない場合は何もしない
  }, [selectedTeam, fetchConversations]);

  // メニュー外をクリックしたら閉じる
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    window.location.href = "/";
  };

  const getUserInitials = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    if (user?.email) {
      return user.email[0].toUpperCase();
    }
    return "U";
  };

  return (
    <div className="flex flex-col h-screen gradient-bg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-background/50 backdrop-blur-sm relative z-[100]">
        <div className="flex items-center gap-3">
          <div className="relative w-10 h-10">
            <Image
              src={isDark ? "/logo-dark.png" : "/logo2.png"}
              alt="スグシル"
              fill
              className="object-contain"
              priority
            />
          </div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            スグシル
          </h1>
        </div>
        
        <div className="flex items-center gap-2">
          {/* テーマ切り替え */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg hover:bg-accent transition-colors"
            aria-label="テーマ切り替え"
          >
            {isDark ? (
              <Sun className="w-5 h-5 text-muted-foreground" />
            ) : (
              <Moon className="w-5 h-5 text-muted-foreground" />
            )}
          </button>

          {/* 通知ボタン */}
          <div className="relative" ref={notificationsRef}>
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className="p-2 rounded-lg hover:bg-accent transition-colors relative"
              aria-label="通知"
            >
              <Bell className="w-5 h-5 text-muted-foreground" />
              {/* 未読通知バッジ（将来的に実装） */}
              {/* <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span> */}
            </button>

            {/* 通知ドロップダウン */}
            {notificationsOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-background border border-border rounded-lg shadow-lg z-[9999] max-h-96 overflow-y-auto">
                <div className="p-4 border-b border-border">
                  <h3 className="font-semibold text-sm">通知</h3>
                </div>
                <div className="p-4">
                  <p className="text-sm text-muted-foreground text-center py-8">
                    通知はありません
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* ユーザーメニュー */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-accent transition-colors"
              aria-label="ユーザーメニュー"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-sm font-medium">
                {getUserInitials()}
              </div>
            </button>

            {/* ユーザーメニュードロップダウン */}
            {userMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-background border border-border rounded-lg shadow-lg z-[9999]">
                {/* ユーザー情報 */}
                <div className="p-4 border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-medium">
                      {getUserInitials()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {user?.firstName && user?.lastName
                          ? `${user.firstName} ${user.lastName}`
                          : user?.email || "ユーザー"}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {user?.email}
                      </p>
                    </div>
                  </div>
                </div>

                {/* メニュー項目 */}
                <div className="p-2">
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      // プロフィールページへの遷移（将来的に実装）
                      alert("プロフィール機能は準備中です");
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors text-left"
                  >
                    <User className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">プロフィール</span>
                  </button>
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      // 設定ページへの遷移（将来的に実装）
                      alert("設定機能は準備中です");
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors text-left"
                  >
                    <Settings className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">設定</span>
                  </button>
                  <div className="border-t border-border my-2"></div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-destructive/10 hover:text-destructive transition-colors text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span className="text-sm">ログアウト</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3カラムレイアウト */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* 左カラム: チーム管理 */}
        <div className={cn(
          "border-r border-border bg-[hsl(var(--sidebar-bg))] overflow-hidden transition-all duration-300",
          teamPanelOpen ? "w-80" : "w-0"
        )}>
          {teamPanelOpen && <TeamPanel />}
        </div>

        {/* チームパネル開閉ボタン */}
        <button
          onClick={() => setTeamPanelOpen(!teamPanelOpen)}
          className={cn(
            "absolute top-1/2 -translate-y-1/2 z-50 p-1.5 rounded-r-lg bg-background/95 backdrop-blur-sm border border-l-0 border-border hover:bg-accent transition-colors shadow-lg",
            teamPanelOpen ? "left-[320px]" : "left-0"
          )}
          style={teamPanelOpen ? { left: '320px' } : { left: '0px' }}
          aria-label={teamPanelOpen ? "チームパネルを閉じる" : "チームパネルを開く"}
        >
          {teamPanelOpen ? (
            <ChevronLeft className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          )}
        </button>

        {/* 中央カラム: AIチャット */}
        <div className={cn(
          "flex-1 flex overflow-hidden transition-all duration-300",
          teamPanelOpen ? "ml-0" : "ml-0"
        )}>
          <ChatPanel />
        </div>

        {/* 右カラム: 資料一覧 */}
        <div className={cn(
          "border-l border-border bg-[hsl(var(--sidebar-bg))] overflow-hidden transition-all duration-300",
          documentPanelOpen ? "w-96" : "w-0"
        )}>
          {documentPanelOpen && <DocumentPanel />}
        </div>

        {/* 資料パネル開閉ボタン */}
        <button
          onClick={() => setDocumentPanelOpen(!documentPanelOpen)}
          className={cn(
            "absolute top-1/2 -translate-y-1/2 z-30 p-1.5 rounded-l-lg bg-background/90 backdrop-blur-sm border border-r-0 border-border hover:bg-accent transition-colors shadow-sm",
            documentPanelOpen ? "right-96" : "right-0"
          )}
          aria-label={documentPanelOpen ? "資料パネルを閉じる" : "資料パネルを開く"}
        >
          {documentPanelOpen ? (
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronLeft className="w-4 h-4 text-muted-foreground" />
          )}
        </button>
      </div>
    </div>
  );
}
