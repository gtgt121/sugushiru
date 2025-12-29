"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  FolderIcon, 
  MessageSquareIcon, 
  UsersIcon, 
  SearchIcon, 
  UploadIcon, 
  PlusIcon,
  ChevronRightIcon,
  SendIcon
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type View = "drive" | "chat" | "teams";

export default function SugushiruApp() {
  const [currentView, setCurrentView] = useState<View>("drive");
  const [messages, setMessages] = useState<{ role: "user" | "ai"; content: string }[]>([]);
  const [inputText, setInputText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [notifications, setNotifications] = useState<string[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  // SSE for real-time notifications
  useEffect(() => {
    const eventSource = new EventSource(`${API_URL}/events`);
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setNotifications((prev) => [...prev, `${data.type}: ${data.data.name}`].slice(-3));
    };
    return () => eventSource.close();
  }, [API_URL]);

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputText.trim()) return;
    
    const userMsg = inputText;
    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    setInputText("");
    setIsStreaming(true);

    // Mock streaming response
    try {
      const response = await fetch(`${API_URL}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: userMsg, team_id: "team_1" }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let aiContent = "";

      setMessages((prev) => [...prev, { role: "ai", content: "" }]);

      while (true) {
        const { done, value } = await reader!.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const dataStr = line.slice(6);
            if (dataStr === "[DONE]") break;
            try {
              const data = JSON.parse(dataStr);
              aiContent += data.text;
              setMessages((prev) => {
                const newMessages = [...prev];
                newMessages[newMessages.length - 1].content = aiContent;
                return newMessages;
              });
            } catch (e) {}
          }
        }
      }
    } catch (error) {
      console.error("Streaming error:", error);
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
        <div className="p-6">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            スグシル
          </h1>
        </div>
        
        <nav className="flex-1 px-4 space-y-2">
          <NavItem 
            icon={<FolderIcon size={20} />} 
            label="共有ドライブ" 
            active={currentView === "drive"} 
            onClick={() => setCurrentView("drive")} 
          />
          <NavItem 
            icon={<MessageSquareIcon size={20} />} 
            label="AIチャット" 
            active={currentView === "chat"} 
            onClick={() => setCurrentView("chat")} 
          />
          <NavItem 
            icon={<UsersIcon size={20} />} 
            label="チーム管理" 
            active={currentView === "teams"} 
            onClick={() => setCurrentView("teams")} 
          />
        </nav>

        <div className="p-4 mt-auto">
          <div className="bg-slate-100 dark:bg-slate-800 rounded-xl p-3 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold">
              田中
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium truncate">田中 太郎</p>
              <p className="text-xs text-slate-500 truncate">開発部 / マネージャー</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Notifications overlay */}
        <div className="absolute top-4 right-4 z-50 space-y-2">
          <AnimatePresence>
            {notifications.map((note, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="bg-white dark:bg-slate-800 shadow-lg border border-slate-200 dark:border-slate-700 px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2"
              >
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                {note}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <header className="h-16 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-8 bg-white/50 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold capitalize">{currentView === "drive" ? "共有ドライブ" : currentView === "chat" ? "AIチャット" : "チーム管理"}</h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input 
                type="text" 
                placeholder="会話や資料を検索..." 
                className="pl-10 pr-4 py-2 bg-slate-100 dark:bg-slate-800 border-none rounded-full text-sm focus:ring-2 focus:ring-blue-500 outline-none w-64"
              />
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            {currentView === "drive" && (
              <motion.div
                key="drive"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-8 h-full overflow-y-auto"
              >
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-xl font-bold">資料一覧</h3>
                  <button className="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:opacity-90 transition-opacity">
                    <UploadIcon size={18} />
                    <span>アップロード</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    { name: "2024年戦略.pdf", type: "PDF", date: "2時間前", dept: "開発部" },
                    { name: "予算計画.xlsx", type: "Excel", date: "昨日", dept: "財務部" },
                    { name: "製品マニュアル.md", type: "Doc", date: "3日前", dept: "開発部" },
                    { name: "ロゴ.png", type: "Image", date: "1週間前", dept: "デザイン部" },
                  ].map((doc, i) => (
                    <div key={i} className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:shadow-md transition-shadow cursor-pointer group">
                      <div className="flex items-start justify-between mb-3">
                        <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/30 rounded-lg flex items-center justify-center text-blue-600">
                          <FolderIcon size={20} />
                        </div>
                        <span className="text-[10px] font-bold px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded uppercase">{doc.type}</span>
                      </div>
                      <h4 className="font-semibold text-slate-900 dark:text-slate-100 mb-1 group-hover:text-blue-600 transition-colors">{doc.name}</h4>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span>{doc.dept}</span>
                        <span>•</span>
                        <span>{doc.date}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {currentView === "chat" && (
              <motion.div
                key="chat"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="h-full flex flex-col"
              >
                <div className="flex-1 overflow-y-auto p-8 space-y-6">
                  {messages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4">
                      <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center">
                        <MessageSquareIcon size={32} />
                      </div>
                      <p className="text-lg">資料についてAIに聞いてみましょう</p>
                      <div className="flex gap-2">
                        <button className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs hover:border-blue-500">
                          「来週の予定を教えて」
                        </button>
                        <button className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs hover:border-blue-500">
                          「予算の合計は？」
                        </button>
                      </div>
                    </div>
                  )}
                  {messages.map((msg, i) => (
                    <div key={i} className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
                      <div className={cn(
                        "max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed shadow-sm",
                        msg.role === "user" 
                          ? "bg-primary text-white rounded-tr-none" 
                          : "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-tl-none"
                      )}>
                        {msg.content}
                      </div>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
                
                <div className="p-6 bg-white/50 backdrop-blur-md border-t border-slate-200 dark:border-slate-800">
                  <div className="max-w-4xl mx-auto flex gap-3">
                    <input 
                      type="text" 
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                      placeholder="メッセージを入力..."
                      className="flex-1 px-6 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    />
                    <button 
                      onClick={handleSendMessage}
                      disabled={isStreaming}
                      className="p-4 bg-primary text-white rounded-2xl shadow-lg hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                      <SendIcon size={24} />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {currentView === "teams" && (
              <motion.div
                key="teams"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="p-8 h-full overflow-y-auto"
              >
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-xl font-bold">チーム一覧</h3>
                  <button className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 rounded-lg flex items-center gap-2 hover:opacity-90 transition-opacity font-medium">
                    <PlusIcon size={18} />
                    <span>チーム作成</span>
                  </button>
                </div>

                <div className="space-y-4">
                  {[
                    { name: "開発コアチーム", members: 12, dept: "開発部", role: "管理者" },
                    { name: "2024 財務プロジェクト", members: 5, dept: "財務部", role: "メンバー" },
                    { name: "デザインガイドライン", members: 8, dept: "デザイン部", role: "メンバー" },
                  ].map((team, i) => (
                    <div key={i} className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-blue-500 transition-colors cursor-pointer">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-indigo-600">
                          <UsersIcon size={24} />
                        </div>
                        <div>
                          <h4 className="font-semibold">{team.name}</h4>
                          <div className="flex items-center gap-3 text-xs text-slate-500">
                            <span>{team.dept}</span>
                            <span>•</span>
                            <span>{team.members} 名のメンバー</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-medium px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded">{team.role}</span>
                        <ChevronRightIcon className="text-slate-400" size={20} />
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active?: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all",
        active 
          ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600" 
          : "text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
      )}
    >
      {icon}
      <span>{label}</span>
      {active && <motion.div layoutId="activeNav" className="ml-auto w-1.5 h-1.5 bg-blue-600 rounded-full" />}
    </button>
  );
}

