"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import { FileText, MessageSquare, Search, Users, Settings, LogOut, Bell, Sparkles, Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { useTheme } from "next-themes"
import { useEffect, useState } from "react"
import { useAuth } from "@/hooks/use-auth"

interface AppLayoutProps {
  children: ReactNode
  activeView: "documents" | "chat" | "search" | "teams" | "settings"
  onViewChange: (view: AppLayoutProps["activeView"]) => void
  rightPanel?: ReactNode
}

const navItems = [
  { id: "documents" as const, icon: FileText, label: "資料" },
  { id: "chat" as const, icon: MessageSquare, label: "AIチャット" },
  { id: "search" as const, icon: Search, label: "検索" },
  { id: "teams" as const, icon: Users, label: "チーム" },
  { id: "settings" as const, icon: Settings, label: "設定" },
]

export function AppLayout({ children, activeView, onViewChange, rightPanel }: AppLayoutProps) {
  const { theme, setTheme } = useTheme()
  const { user, logout } = useAuth()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleLogout = () => {
    logout()
    window.location.href = "/"
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Header */}
      <header className="flex h-14 items-center justify-between border-b border-border bg-card/50 px-4 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="relative h-9 w-9 flex-shrink-0">
              {/* ダークモード用ロゴ */}
              <Image
                src="/logo.png"
                alt="スグシル"
                fill
                className="object-contain dark:block hidden"
                priority
              />
              {/* ライトモード用ロゴ */}
              <Image
                src="/logo-light.png"
                alt="スグシル"
                fill
                className="object-contain dark:hidden block"
                priority
              />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">スグシル</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {mounted && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              title={theme === "dark" ? "ライトモードに切り替え" : "ダークモードに切り替え"}
            >
              {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
          )}
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="h-5 w-5" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-background" />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                <Avatar className="h-8 w-8 ring-2 ring-primary/20">
                  <AvatarImage src="/placeholder.svg" alt="User" />
                  <AvatarFallback className="bg-gradient-to-br from-primary to-accent text-white">
                    {user?.firstName?.[0] || user?.email?.[0]?.toUpperCase() || "U"}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="gradient-card border-gradient w-56">
              <DropdownMenuLabel>
                {user?.email || "マイアカウント"}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem>プロフィール</DropdownMenuItem>
              <DropdownMenuItem>設定</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                ログアウト
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <aside className="flex w-16 flex-col items-center gap-2 border-r border-border bg-sidebar py-4">
          {navItems.map((item) => (
            <Button
              key={item.id}
              variant={activeView === item.id ? "default" : "ghost"}
              size="icon"
              onClick={() => onViewChange(item.id)}
              title={item.label}
              className={cn(
                "h-11 w-11 transition-all",
                activeView === item.id && "gradient-primary glow-primary shadow-lg",
              )}
            >
              <item.icon className="h-5 w-5" />
            </Button>
          ))}
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">{children}</main>

        {/* Right Panel (Optional) */}
        {rightPanel && (
          <aside className="w-80 overflow-auto border-l border-border bg-card/50 backdrop-blur-sm">{rightPanel}</aside>
        )}
      </div>
    </div>
  )
}
