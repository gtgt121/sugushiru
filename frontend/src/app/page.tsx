"use client";

import { useEffect, useState } from "react";
import { MainDashboard } from "@/components/MainDashboard";
import { AuthScreen } from "@/components/AuthScreen";
import { useAuthStore } from "@/store/authStore";

export default function Home() {
  const { user, checkAuth } = useAuthStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth().finally(() => setLoading(false));
  }, [checkAuth]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground">読み込み中...</p>
        </div>
      </div>
    );
  }

  return user ? <MainDashboard /> : <AuthScreen />;
}

