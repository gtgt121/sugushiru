"use client";

import { Button } from "@/components/ui/Button";
import { Moon, Sun } from "lucide-react";
import { useThemeStore } from "@/store/themeStore";
import Image from "next/image";

export function AuthScreen() {
  const { isDark, toggleTheme } = useThemeStore();

  return (
    <div className="flex min-h-screen items-center justify-center gradient-bg relative">
      {/* Theme Toggle */}
      <button
        onClick={toggleTheme}
        className="absolute top-6 right-6 p-3 rounded-xl glass hover:scale-105 transition-transform"
        aria-label="テーマ切り替え"
      >
        {isDark ? (
          <Sun className="w-6 h-6 text-yellow-500" />
        ) : (
          <Moon className="w-6 h-6 text-slate-700" />
        )}
      </button>

      <div className="w-full max-w-md space-y-8 p-8">
        <div className="text-center">
          <div className="flex justify-center mb-8">
            <div className="relative w-24 h-24">
              <Image
                src={isDark ? "/logo-dark.png" : "/logo2.png"}
                alt="スグシル"
                width={96}
                height={96}
                className="object-contain"
                priority
              />
            </div>
          </div>
          <h1 className="text-5xl font-bold mb-3 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            スグシル
          </h1>
          <p className="text-xl text-muted-foreground">
            AIドキュメント共有プラットフォーム
          </p>
        </div>

        <div className="mt-12 space-y-4">
          <Button
            onClick={() => (window.location.href = "/api/auth/login")}
            className="w-full h-14 text-lg shadow-2xl bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
            size="lg"
          >
            ログイン / サインアップ
          </Button>
        </div>

        <div className="mt-12 text-center">
          <p className="text-muted-foreground mb-6">
            リアルタイムAI搭載のドキュメント共有・チーム協業プラットフォーム
          </p>
          <div className="flex items-center justify-center gap-6 text-sm font-medium">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-gradient-to-r from-blue-500 to-purple-600"></div>
              <span>リアルタイムAI</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-gradient-to-r from-blue-500 to-purple-600"></div>
              <span>資料共有</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-gradient-to-r from-blue-500 to-purple-600"></div>
              <span>チーム管理</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
