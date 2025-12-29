"use client";

import { useState, useRef, useEffect } from "react";
import { useChatStore, ChatType } from "@/store/chatStore";
import { useTeamStore } from "@/store/teamStore";
import { useDocumentStore } from "@/store/documentStore";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import {
  Send,
  Plus,
  Sparkles,
  Loader2,
  Users,
  User,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  FileText,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn, formatDateTime } from "@/lib/utils";

export function ChatPanel() {
  const {
    conversations,
    selectedConversation,
    setSelectedConversation,
    createConversation,
    sendMessage,
    streaming,
    loading,
    currentStreamingMessage,
    currentChatType,
    setCurrentChatType,
    fetchConversations,
    deleteConversation,
    cleanupTemporaryConversations,
    refreshMessages,
  } = useChatStore();
  const { selectedTeam, teams, setSelectedTeam } = useTeamStore();
  const { documents, fetchDocuments } = useDocumentStore();

  const [message, setMessage] = useState("");
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<Set<string>>(new Set());
  const [showDocumentsList, setShowDocumentsList] = useState(false);
  const [conversationListOpen, setConversationListOpen] = useState(true);
  const [showTeamSelectDialog, setShowTeamSelectDialog] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Array<{ user_id: string; user_name: string }>>([]);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const messagePollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const typingPollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [selectedConversation?.messages, currentStreamingMessage]);

  // 個人チャットの場合、個人の資料を取得
  // チームチャットの場合、選択されたチームの資料を取得
  useEffect(() => {
    if (selectedConversation?.chatType === "personal") {
      fetchDocuments(undefined, true);
    } else if (selectedConversation?.chatType === "team" && selectedConversation?.teamId) {
      fetchDocuments(selectedConversation.teamId, false);
    }
  }, [selectedConversation?.chatType, selectedConversation?.id, selectedConversation?.teamId, fetchDocuments]);

  // 資料が取得されたら、全て選択状態にする
  useEffect(() => {
    if (documents.length > 0 && selectedConversation) {
      // 個人チャットまたはチームチャットの場合、全ての資料を選択状態にする
      if (selectedConversation.chatType === "personal" || selectedConversation.chatType === "team") {
        setSelectedDocumentIds(new Set(documents.map(doc => doc.id)));
      }
    } else if (selectedConversation && documents.length === 0) {
      // 資料がない場合は選択をクリア
      setSelectedDocumentIds(new Set());
    }
  }, [documents, selectedConversation]);

  // コンポーネントがアンマウントされる時、一時的な会話をクリーンアップ
  useEffect(() => {
    return () => {
      cleanupTemporaryConversations();
    };
  }, [cleanupTemporaryConversations]);

  useEffect(() => {
    // 個人チャットの場合はチーム選択不要、チーム共有チャットの場合はチーム選択が必要
    if (currentChatType === "personal") {
      fetchConversations(null, currentChatType).catch((error) => {
        console.error("Failed to fetch personal conversations:", error);
      });
    } else if (selectedTeam) {
      // チームが変更された場合、選択中の会話をクリア（別のチームの会話を表示しないように）
      if (selectedConversation && selectedConversation.chatType === "team" && selectedConversation.teamId !== selectedTeam.id) {
        setSelectedConversation(null);
      }
      fetchConversations(selectedTeam.id, currentChatType).catch((error) => {
        console.error("Failed to fetch team conversations:", error);
      });
    } else {
      // チームが選択されていない場合、チーム会話を開いていればクリア
      if (selectedConversation && selectedConversation.chatType === "team") {
        setSelectedConversation(null);
      }
    }
  }, [currentChatType, selectedTeam, fetchConversations, selectedConversation, setSelectedConversation]);

  const handleSend = async () => {
    if (!message.trim() || !selectedConversation || streaming) return;

    const messageToSend = message;
    setMessage("");

    try {
      // 個人チャットまたはチームチャットの場合、選択された資料のIDを送信
      const docIds = (selectedConversation.chatType === "personal" || selectedConversation.chatType === "team")
        ? Array.from(selectedDocumentIds)
        : undefined;
      
      await sendMessage(
        selectedConversation.id,
        messageToSend,
        () => {}, // onChunk callback
        docIds
      );
    } catch (error) {
      // エラー時はメッセージを復元
      setMessage(messageToSend);
      alert(error instanceof Error ? error.message : "メッセージの送信に失敗しました");
    }
  };

  const handleNewChat = async () => {
    console.log("handleNewChat called, selectedTeam:", selectedTeam, "chatType:", currentChatType);
    
    // チーム共有チャットの場合
    if (currentChatType === "team") {
      if (teams.length === 0) {
        alert("チームがありません。まずチームを作成してください。");
        return;
      }
      
      // 既にチームが選択されている場合は、そのチームで直接会話を作成
      if (selectedTeam) {
        console.log("Creating new team conversation for selected team:", selectedTeam.id);
        try {
          await createConversation(selectedTeam.id, "新しい会話", currentChatType);
          console.log("Conversation created successfully");
        } catch (error) {
          console.error("Failed to create conversation:", error);
          alert(`会話の作成に失敗しました: ${error instanceof Error ? error.message : String(error)}`);
        }
        return;
      }
      
      // チームが選択されていない場合はチーム選択ダイアログを表示
      setShowTeamSelectDialog(true);
      return;
    }
    
    // 個人チャットの場合は直接作成
    console.log("Creating new personal conversation");
    try {
      await createConversation(null, "新しい会話", currentChatType);
      console.log("Conversation created successfully");
    } catch (error) {
      console.error("Failed to create conversation:", error);
      alert(`会話の作成に失敗しました: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const handleTeamSelectForChat = async (team: typeof teams[0]) => {
    setShowTeamSelectDialog(false);
    setSelectedTeam(team); // チームを選択状態にする
    
    console.log("Creating new conversation for team:", team.id, "type:", currentChatType);
    try {
      await createConversation(team.id, "新しい会話", currentChatType);
      console.log("Conversation created successfully");
    } catch (error) {
      console.error("Failed to create conversation:", error);
      alert(`会話の作成に失敗しました: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const handleChatTypeChange = (type: ChatType) => {
    // 一時的な会話をクリーンアップしてからチャットタイプを変更
    cleanupTemporaryConversations();
    setCurrentChatType(type);
    setSelectedConversation(null);
    
    // チーム共有チャットに切り替えた場合、チームが選択されていない場合は選択を促す
    if (type === "team" && !selectedTeam) {
      // チームが選択されていない場合は、会話を取得しない（既にuseEffectで処理されている）
    }
  };

  const handleDeleteConversation = async (conversationId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("この会話を削除しますか？")) {
      try {
        await deleteConversation(conversationId);
      } catch (error) {
        alert("会話の削除に失敗しました");
      }
    }
  };

  const filteredConversations = conversations.filter(c => c.chatType === currentChatType);

  return (
    <div className="flex-1 flex flex-col bg-[hsl(var(--chat-bg))] relative z-10">
      {/* Conversation List Header */}
      <div className="border-b border-border bg-background/50 backdrop-blur-sm">
        <div className="p-2 flex items-center gap-2">
          {/* Chat Type Toggle */}
          <div className="flex gap-2 p-1 bg-background/50 rounded-lg">
            <button
              onClick={() => handleChatTypeChange("personal")}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-md transition-all text-sm font-medium",
                currentChatType === "personal"
                  ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-md"
                  : "hover:bg-accent"
              )}
            >
              <User className="w-4 h-4" />
              個人
            </button>
            <button
              onClick={() => handleChatTypeChange("team")}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-md transition-all text-sm font-medium",
                currentChatType === "team"
                  ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-md"
                  : "hover:bg-accent"
              )}
            >
              <Users className="w-4 h-4" />
              チーム
            </button>
          </div>

          <Button 
            onClick={handleNewChat} 
            className="shadow-md" 
            size="sm"
            disabled={currentChatType === "team" && !selectedTeam}
          >
            <Plus className="w-4 h-4 mr-2" />
            新しい会話
          </Button>

          {/* Conversation List - Horizontal Scroll */}
          {currentChatType === "team" && !selectedTeam ? (
            <div className="flex-1 flex items-center justify-center p-4">
              <p className="text-sm text-muted-foreground">
                チームを選択してください
              </p>
            </div>
          ) : filteredConversations.length > 0 ? (
            <div className="flex-1 flex gap-2 overflow-x-auto pb-1">
              {filteredConversations.map((conv) => {
                const team = conv.chatType === "team" ? teams.find(t => t.id === conv.teamId) : null;
                return (
                  <div
                    key={conv.id}
                    className={cn(
                      "group relative flex flex-col gap-0.5 px-2.5 py-1.5 rounded-lg text-sm transition-all border flex-shrink-0 min-w-[120px] max-w-[200px]",
                      selectedConversation?.id === conv.id
                        ? "bg-gradient-to-r from-blue-500/20 to-purple-600/20 border-blue-500/50"
                        : "bg-background/50 hover:bg-accent border-transparent"
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setSelectedConversation(conv)}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="truncate font-medium text-xs leading-tight">{conv.title}</div>
                        {team && (
                          <div className="truncate text-[10px] text-muted-foreground mt-0.5 leading-tight">
                            {team.name}
                          </div>
                        )}
                      </button>
                      <button
                        onClick={(e) => handleDeleteConversation(conv.id, e)}
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-destructive/20 transition-opacity flex-shrink-0"
                        title="削除"
                      >
                        <X className="w-3 h-3 text-muted-foreground hover:text-destructive" />
                      </button>
                    </div>
                    <p className="text-[10px] text-muted-foreground truncate leading-tight">
                      {formatDateTime(conv.updatedAt || conv.createdAt)}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            !loading && (
              <p className="text-sm text-muted-foreground ml-auto">
                {currentChatType === "personal" ? "個人" : "チーム"}会話がありません
              </p>
            )
          )}

          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground ml-auto">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>読み込み中...</span>
            </div>
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedConversation ? (
          <>
            {/* Header */}
            <div className="border-b border-border bg-background/50 backdrop-blur-sm" style={{ paddingLeft: 'calc(1rem + 40px)' }}>
              <div className="p-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500/20 to-purple-600/20 flex items-center justify-center flex-shrink-0">
                    {selectedConversation.chatType === "personal" ? (
                      <User className="w-4 h-4 text-primary" />
                    ) : (
                      <Users className="w-4 h-4 text-primary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-semibold text-sm truncate">{selectedConversation.title}</h2>
                      {selectedConversation.chatType === "team" && (() => {
                        const team = teams.find(t => t.id === selectedConversation.teamId);
                        return team ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary flex-shrink-0">
                            {team.name}
                          </span>
                        ) : null;
                      })()}
                    </div>
                    {/* Documents List for Personal/Team Chat - Compact */}
                    {((selectedConversation.chatType === "personal" || selectedConversation.chatType === "team") && documents.length > 0) && (
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        {documents.map((doc) => {
                          const isSelected = selectedDocumentIds.has(doc.id);
                          return (
                            <label
                              key={doc.id}
                              className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] hover:bg-accent/50 cursor-pointer transition-colors border border-border/50"
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  const newSet = new Set(selectedDocumentIds);
                                  if (e.target.checked) {
                                    newSet.add(doc.id);
                                  } else {
                                    newSet.delete(doc.id);
                                  }
                                  setSelectedDocumentIds(newSet);
                                }}
                                className="w-3 h-3 rounded border-border text-primary focus:ring-primary"
                              />
                              <span className="text-[10px] text-foreground truncate max-w-[80px]">
                                {doc.name.length > 12 ? `${doc.name.substring(0, 12)}...` : doc.name}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6" style={{ paddingLeft: 'calc(1.5rem + 40px)' }}>
            {selectedConversation.messages.length === 0 &&
            !currentStreamingMessage && !streaming && typingUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center max-w-2xl mx-auto">
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center mb-6 shadow-2xl">
                  <Sparkles className="w-10 h-10 text-white" />
                </div>
                <h2 className="text-3xl font-bold mb-3 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  資料について質問してください
                </h2>
                <p className="text-muted-foreground text-lg">
                  アップロードした資料の内容について、AIに質問できます。
                  <br />
                  Dify AIがリアルタイムで回答します。
                </p>
              </div>
            ) : (
              <>
                {selectedConversation.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "max-w-4xl",
                      msg.role === "user" ? "ml-auto text-right" : "mr-auto"
                    )}
                  >
                    <div className={cn(
                      "prose prose-sm dark:prose-invert max-w-none leading-relaxed",
                      msg.role === "user" ? "text-muted-foreground" : "text-foreground"
                    )}>
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                  </div>
                ))}

                {streaming && !currentStreamingMessage && (
                  <div className="max-w-4xl mr-auto">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm">AIが考えています...</span>
                    </div>
                  </div>
                )}

                {currentStreamingMessage && (
                  <div className="max-w-4xl mr-auto">
                    <div className="prose prose-sm dark:prose-invert max-w-none leading-relaxed text-foreground">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {currentStreamingMessage}
                      </ReactMarkdown>
                      <span className="inline-block w-2 h-5 ml-1 bg-blue-500 animate-pulse-slow rounded" />
                    </div>
                  </div>
                )}
                {/* Typing Indicator */}
                {typingUsers.length > 0 && (
                  <div className="flex gap-4 justify-start">
                    <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-muted/50">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                        <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                        <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {typingUsers.map(u => u.user_name).join(", ")}
                        {typingUsers.length === 1 ? "が入力中..." : "が入力中..."}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="border-t border-border p-3 bg-background/50 backdrop-blur-sm" style={{ paddingLeft: 'calc(0.75rem + 40px)' }}>
            <div className="max-w-4xl mx-auto">
              <div className="flex gap-2">
                <Input
                  placeholder="メッセージを入力..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    // IMEの変換中（isComposing === true）の場合はEnterキーを無視
                    if (e.key === "Enter" && !e.shiftKey && !(e.nativeEvent as any).isComposing) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  disabled={streaming}
                  className="flex-1 h-10 bg-background shadow-sm"
                />
                <Button
                  onClick={handleSend}
                  disabled={!message.trim() || streaming}
                  size="icon"
                  className="h-10 w-10 shadow-lg"
                >
                  {streaming ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>
          </div>
          </>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-500/10 to-purple-600/10 flex items-center justify-center mx-auto mb-6">
                <Sparkles className="w-10 h-10 text-muted-foreground" />
              </div>
              <h2 className="text-xl font-semibold mb-2">
                {currentChatType === "team" && !selectedTeam 
                  ? "チームを選択してください" 
                  : "新しい会話を開始してください"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {currentChatType === "team" && !selectedTeam
                  ? "左側のパネルからチームを選択してください"
                  : "左側の「新しい会話」ボタンをクリックして開始"}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Team Selection Dialog for New Chat */}
      {showTeamSelectDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowTeamSelectDialog(false)}>
          <div className="bg-background border border-border rounded-xl shadow-lg w-full max-w-md max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Dialog Header */}
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h2 className="text-lg font-bold">チームを選択</h2>
              <Button
                onClick={() => setShowTeamSelectDialog(false)}
                size="sm"
                variant="ghost"
                className="h-8 w-8 p-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Team List */}
            <div className="flex-1 overflow-y-auto p-4">
              {teams.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  チームがありません
                </p>
              ) : (
                <div className="space-y-2">
                  {teams.map((team) => (
                    <button
                      key={team.id}
                      onClick={() => handleTeamSelectForChat(team)}
                      className={cn(
                        "w-full p-4 rounded-xl transition-all border text-left",
                        selectedTeam?.id === team.id
                          ? "bg-gradient-to-r from-blue-500/10 to-purple-600/10 border-blue-500 shadow-md"
                          : "border-border hover:bg-accent/50"
                      )}
                    >
                      <div className="flex items-start gap-3">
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
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
