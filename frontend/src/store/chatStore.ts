import { create } from "zustand";

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  isStreaming?: boolean;
}

export type ChatType = "personal" | "team";

interface Conversation {
  id: string;
  title: string;
  teamId: string;
  chatType: ChatType;
  createdAt: string;
  updatedAt?: string;
  messages: Message[];
}

interface ChatState {
  conversations: Conversation[];
  selectedConversation: Conversation | null;
  loading: boolean;
  streaming: boolean;
  currentStreamingMessage: string;
  currentChatType: ChatType;
  lastConversationsFetchKey: string;
  conversationsCache: {
    personal: Conversation[] | null;
    team: { [teamId: string]: Conversation[] };
  };
  setConversations: (conversations: Conversation[]) => void;
  setSelectedConversation: (conversation: Conversation | null) => void;
  setCurrentChatType: (chatType: ChatType) => void;
  fetchConversations: (teamId: string | null, chatType?: ChatType) => Promise<void>;
  createConversation: (teamId: string | null, title: string, chatType: ChatType) => Promise<void>;
  sendMessage: (
    conversationId: string,
    message: string,
    onChunk: (chunk: string) => void,
    documentIds?: string[]
  ) => Promise<void>;
  appendStreamingChunk: (chunk: string) => void;
  finalizeStreamingMessage: () => void;
  cleanupTemporaryConversations: () => void;
  invalidateCache: (chatType: ChatType, teamId?: string) => void;
  refreshMessages: (conversationId: string) => Promise<void>;
  deleteConversation: (conversationId: string) => Promise<void>;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  selectedConversation: null,
  loading: true, // 初期状態はtrue（初回フェッチ待ち）
  streaming: false,
  currentStreamingMessage: "",
  currentChatType: "personal",
  lastConversationsFetchKey: "",
  conversationsCache: {
    personal: null,
    team: {},
  },

  setConversations: (conversations) => set({ conversations }),
  setSelectedConversation: (conversation) => {
    const state = get();
    // 会話が切り替えられた時、前の会話が一時的でメッセージがない場合は削除
    if (state.selectedConversation && 
        state.selectedConversation.id.startsWith("temp-") && 
        state.selectedConversation.messages.length === 0) {
      set((s) => ({
        conversations: s.conversations.filter((c) => c.id !== state.selectedConversation!.id),
        selectedConversation: conversation,
      }));
    } else {
      set({ selectedConversation: conversation });
    }
  },
  setCurrentChatType: (chatType) => {
    const state = get();
    
    // キャッシュから該当するタイプの会話を取得
    let conversationsToSet: Conversation[] | null = null;
    if (chatType === "personal") {
      conversationsToSet = state.conversationsCache.personal; // null の場合は未取得
    } else {
      // チームチャットの場合は現在選択されているチームのキャッシュを探す
      // (MainDashboardのuseEffectでfetchConversationsが呼ばれるので、
      // ここでは一時的に空にするか、既存のフィルタリングを維持)
      conversationsToSet = state.conversations.filter((c) => c.chatType === "team");
    }

    // チャットタイプを変更し、表示データを更新
    // キャッシュが未取得(null)の時に空配列で上書きすると「会話がありません」が出やすいので、
    // ここでは conversations は触らず、fetchConversations の結果/キャッシュ表示に任せる。
    if (conversationsToSet !== null) {
      set({
        currentChatType: chatType,
        conversations: conversationsToSet,
      });
    } else {
      set({ currentChatType: chatType });
    }
    
    // 一時的な会話（メッセージなし）を削除
    if (state.selectedConversation && 
        state.selectedConversation.id.startsWith("temp-") && 
        state.selectedConversation.messages.length === 0) {
      set((s) => ({
        conversations: s.conversations.filter((c) => c.id !== state.selectedConversation!.id),
        selectedConversation: null,
      }));
    }
  },

  fetchConversations: async (teamId: string | null, chatType?: ChatType) => {
    const state = get();
    const targetChatType = chatType || state.currentChatType;
    const cacheKey = targetChatType === "personal" ? "personal" : teamId || "";
    const fetchKey = `${targetChatType}:${cacheKey}`;
    set({ lastConversationsFetchKey: fetchKey });
    
    // キャッシュが存在する場合は即座に表示しつつ、裏で必ず再取得（revalidate）する
    const cached =
      targetChatType === "personal"
        ? state.conversationsCache.personal
        : cacheKey
          ? state.conversationsCache.team[cacheKey] || null
          : null;
    if (cached !== null) {
      const temporaryConversations = state.conversations.filter(
        (c) => c.id.startsWith("temp-") && c.chatType === targetChatType
      );
      set({
        conversations: [...cached, ...temporaryConversations],
        loading: false, // キャッシュがある場合は即座に表示できるのでloadingをfalseに
      });
    } else {
      // キャッシュがない場合はローディング状態にする
      set({ loading: true });
    }
    
    try {
      // 個人チャットの場合はteam_idを送信しない
      const teamParam = teamId ? `team_id=${teamId}` : "";
      const typeParam = targetChatType ? `&chat_type=${targetChatType}` : targetChatType ? `chat_type=${targetChatType}` : "";
      const params = [teamParam, typeParam].filter(Boolean).join("&");
      const url = `${API_URL}/api/conversations${params ? `?${params}` : ""}`;
      
      const res = await fetch(url, {
        credentials: "include",
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error(`Failed to fetch conversations: ${res.status} ${errorText}`);
        throw new Error(`HTTP ${res.status}: ${errorText}`);
      }
      
      const fetchedConversations = await res.json();
      
      // キャッシュに保存
      set((state) => {
        // 途中でタブ/チームが変わっていたら、キャッシュ更新のみ行い表示は上書きしない
        const stillLatest = get().lastConversationsFetchKey === fetchKey;
        const temporaryConversations = state.conversations.filter(
          (c) => c.id.startsWith("temp-") && c.chatType === targetChatType
        );
        
        const newCache = { ...state.conversationsCache };
        if (targetChatType === "personal") {
          newCache.personal = fetchedConversations;
        } else if (cacheKey) {
          newCache.team[cacheKey] = fetchedConversations;
        }
        
        return {
          conversations:
            stillLatest && get().currentChatType === targetChatType
              ? [...fetchedConversations, ...temporaryConversations]
              : state.conversations,
          conversationsCache: newCache,
          loading: false,
        };
      });
    } catch (error) {
      console.error("Failed to fetch conversations:", error);
      // エラー時にリストを空で上書きしない（表示は維持して loading だけ落とす）
      set({ loading: false });
    }
  },

  createConversation: async (teamId: string | null, title: string, chatType: ChatType) => {
    console.log("createConversation called with:", { teamId, title, chatType });
    
    // 一時的な会話を作成（バックエンドには保存しない）
    const tempId = `temp-${Date.now()}`;
        const temporaryConversation: Conversation = {
          id: tempId,
          title: title,
          teamId: teamId || "",
          chatType: chatType,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          messages: [],
        };
    
    // 即座に状態を更新（UIを即座に反映）
    set((state) => ({
      conversations: [...state.conversations, temporaryConversation],
      selectedConversation: temporaryConversation,
    }));
    
    // キャッシュを無効化（次回フェッチ時に再取得）
    get().invalidateCache(chatType, teamId || undefined);
  },

  sendMessage: async (
    conversationId: string,
    message: string,
    onChunk: (chunk: string) => void,
    documentIds?: string[]
  ) => {
    const state = get();
    const currentConv = state.selectedConversation;
    
    // 一時的な会話の場合は、先にバックエンドに保存
    let actualConversationId = conversationId;
    if (conversationId.startsWith("temp-") && currentConv) {
      try {
        // 最初の発言からタイトルを自動生成（「新しい会話」のまま保存しない）
        const derivedTitle =
          currentConv.title === "新しい会話"
            ? message.slice(0, 15) + (message.length > 15 ? "..." : "")
            : currentConv.title;

        const res = await fetch(`${API_URL}/api/conversations`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ 
            team_id: currentConv.teamId || "", 
            title: derivedTitle,
            chat_type: currentConv.chatType 
          }),
        });
        
        if (res.ok) {
          const newConversation = await res.json();
          actualConversationId = newConversation.id;
          
          // 一時的な会話を実際の会話に置き換え
        const conversationWithMessages: Conversation = {
          id: newConversation.id,
          title: newConversation.title || derivedTitle,
          teamId: newConversation.teamId,
          chatType: newConversation.chatType as ChatType,
          createdAt: newConversation.createdAt,
          updatedAt: newConversation.updatedAt || newConversation.createdAt,
          messages: [],
        };
          
          set((state) => {
            const updatedConversations = state.conversations.map((c) =>
              c.id === conversationId ? conversationWithMessages : c
            );
            
            // キャッシュを無効化
            get().invalidateCache(currentConv.chatType, currentConv.teamId || undefined);
            
            return {
              conversations: updatedConversations,
              selectedConversation:
                state.selectedConversation?.id === conversationId
                  ? conversationWithMessages
                  : state.selectedConversation,
            };
          });
        } else {
          const errorText = await res.text();
          console.error(`Failed to create conversation: ${res.status} ${errorText}`);
          throw new Error(`会話の作成に失敗しました: ${res.status} ${errorText}`);
        }
      } catch (error) {
        console.error("Failed to save conversation before sending message:", error);
        // エラー時は一時的な会話を削除せず、エラーを再スローしてユーザーに通知
        throw error;
      }
    }
    
    set({ streaming: true, currentStreamingMessage: "" });
    
    // Show loading state immediately
    console.log("Starting to send message, streaming:", true);

    // Add user message (一時的に表示、バックエンドから取得したメッセージで置き換えられる)
    const tempUserMessageId = `temp-user-${Date.now()}`;
    const userMessage: Message = {
      id: tempUserMessageId,
      role: "user",
      content: message,
      timestamp: new Date().toISOString(),
    };

    set((state) => {
      // 既に同じメッセージが存在しないかチェック
      const existingMessage = state.selectedConversation?.messages.find(
        (m) => m.content === message && m.role === "user"
      );
      if (existingMessage) {
        // 既に存在する場合は追加しない
        return {};
      }
      
      return {
        selectedConversation: state.selectedConversation
          ? {
              ...state.selectedConversation,
              messages: [...state.selectedConversation.messages, userMessage],
            }
          : null,
      };
    });

    try {
      // Use Dify API for streaming
      const response = await fetch(`${API_URL}/api/chat/dify/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          conversation_id: actualConversationId,
          message: message,
          document_ids: documentIds || undefined,
        }),
      });

      if (!response.ok) throw new Error("Stream failed");

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) throw new Error("No reader available");

      let fullResponse = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            if (!data || data === "[DONE]") continue;

            try {
              const parsed = JSON.parse(data);
              
              // Handle Dify streaming format
              if (parsed.event === "agent_message" || parsed.event === "message") {
                const content = parsed.answer || parsed.content || "";
                if (content) {
                  fullResponse += content;
                  onChunk(content);
                  set({ currentStreamingMessage: fullResponse });
                }
              }
            } catch (e) {
              // Skip invalid JSON
              console.error("Failed to parse SSE data:", e);
            }
          }
        }
      }

      // Finalize message - バックエンドから最新の会話を取得して重複を避ける
      // メッセージはバックエンドで保存されているので、再取得して最新状態を反映
      const state = get();
      if (state.selectedConversation) {
        // 会話を再取得して最新のメッセージを反映
        const teamId = state.selectedConversation.chatType === "personal" 
          ? null 
          : state.selectedConversation.teamId;
        await get().fetchConversations(teamId, state.selectedConversation.chatType);
        
        // 再取得後、同じ会話を選択し直す（一時的なメッセージを削除）
        const updatedState = get();
        const updatedConv = updatedState.conversations.find(
          (c) => c.id === actualConversationId
        );
        if (updatedConv) {
          // 一時的なメッセージを除外して、バックエンドから取得したメッセージのみを使用
          const cleanMessages = updatedConv.messages.filter(
            (m) => !m.id.startsWith("temp-")
          );
          set({ 
            selectedConversation: {
              ...updatedConv,
              messages: cleanMessages,
            },
            streaming: false,
            currentStreamingMessage: "",
          });
        } else {
          set({ streaming: false, currentStreamingMessage: "" });
        }
      } else {
        set({ streaming: false, currentStreamingMessage: "" });
      }
    } catch (error) {
      console.error("Failed to send message:", error);
      set({ streaming: false, currentStreamingMessage: "" });
    }
  },

  appendStreamingChunk: (chunk: string) => {
    set((state) => ({
      currentStreamingMessage: state.currentStreamingMessage + chunk,
    }));
  },

  finalizeStreamingMessage: () => {
    const { currentStreamingMessage, selectedConversation } = get();
    if (currentStreamingMessage && selectedConversation) {
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: currentStreamingMessage,
        timestamp: new Date().toISOString(),
      };

      set({
        selectedConversation: {
          ...selectedConversation,
          messages: [...selectedConversation.messages, assistantMessage],
        },
        streaming: false,
        currentStreamingMessage: "",
      });
    }
  },

  refreshConversation: async (conversationId: string) => {
    try {
      const res = await fetch(
        `${API_URL}/api/conversations?team_id=${conversationId}`,
        {
          credentials: "include",
        }
      );
      if (res.ok) {
        const conversations = await res.json();
        const updatedConv = conversations.find((c: Conversation) => c.id === conversationId);
        if (updatedConv) {
          set((state) => {
            const updatedConversations = state.conversations.map((c) =>
              c.id === conversationId ? updatedConv : c
            );
            return {
              conversations: updatedConversations,
              selectedConversation:
                state.selectedConversation?.id === conversationId
                  ? updatedConv
                  : state.selectedConversation,
            };
          });
        }
      }
    } catch (error) {
      console.error("Failed to refresh conversation:", error);
    }
  },

  deleteConversation: async (conversationId: string) => {
    // 一時的な会話の場合は、バックエンドに削除リクエストを送らずに削除
    if (conversationId.startsWith("temp-")) {
      set((state) => {
        const updatedConversations = state.conversations.filter(
          (c) => c.id !== conversationId
        );
        return {
          conversations: updatedConversations,
          selectedConversation:
            state.selectedConversation?.id === conversationId
              ? null
              : state.selectedConversation,
        };
      });
      return;
    }
    
    try {
      const res = await fetch(`${API_URL}/api/conversations/${conversationId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        set((state) => {
          const deletedConv = state.conversations.find((c) => c.id === conversationId);
          const updatedConversations = state.conversations.filter(
            (c) => c.id !== conversationId
          );
          
          // キャッシュも更新
          if (deletedConv) {
            get().invalidateCache(deletedConv.chatType as ChatType, deletedConv.teamId);
          }
          
          return {
            conversations: updatedConversations,
            selectedConversation:
              state.selectedConversation?.id === conversationId
                ? null
                : state.selectedConversation,
          };
        });
      } else {
        throw new Error("Failed to delete conversation");
      }
    } catch (error) {
      console.error("Failed to delete conversation:", error);
      throw error;
    }
  },

  cleanupTemporaryConversations: () => {
    // メッセージがない一時的な会話をすべて削除
    set((state) => ({
      conversations: state.conversations.filter(
        (c) => !(c.id.startsWith("temp-") && c.messages.length === 0)
      ),
    }));
  },

  invalidateCache: (chatType: ChatType, teamId?: string) => {
    set((state) => {
      const newCache = { ...state.conversationsCache };
      if (chatType === "personal") {
        newCache.personal = null;
      } else if (teamId) {
        delete newCache.team[teamId];
      }
      return { conversationsCache: newCache };
    });
  },

  refreshMessages: async (conversationId: string) => {
    try {
      const state = get();
      const conversation = state.conversations.find((c) => c.id === conversationId);
      if (!conversation) return;

      // 会話のメッセージを再取得
      const teamId = conversation.chatType === "personal" ? null : conversation.teamId;
      const chatType = conversation.chatType;
      const queryParams = new URLSearchParams();
      if (teamId) queryParams.append("team_id", teamId);
      if (chatType) queryParams.append("chat_type", chatType);

      const res = await fetch(`${API_URL}/api/conversations?${queryParams.toString()}`, {
        credentials: "include",
      });
      if (res.ok) {
        const conversations = await res.json();
        const updatedConv = conversations.find((c: Conversation) => c.id === conversationId);
        if (updatedConv) {
          set((state) => {
            // 既存のメッセージIDを保持して重複を防ぐ
            const existingMessageIds = new Set(
              state.selectedConversation?.messages.map((msg) => msg.id) || []
            );

            // 新しいメッセージのみを追加
            const newMessages = updatedConv.messages.filter(
              (msg: Message) => !existingMessageIds.has(msg.id)
            );

            if (state.selectedConversation?.id === conversationId) {
              return {
                selectedConversation: {
                  ...state.selectedConversation,
                  messages: [...state.selectedConversation.messages, ...newMessages],
                  updatedAt: updatedConv.updatedAt,
                },
                conversations: state.conversations.map((c) =>
                  c.id === conversationId
                    ? { ...c, messages: updatedConv.messages, updatedAt: updatedConv.updatedAt }
                    : c
                ),
              };
            }
            return {
              conversations: state.conversations.map((c) =>
                c.id === conversationId
                  ? { ...c, messages: updatedConv.messages, updatedAt: updatedConv.updatedAt }
                  : c
              ),
            };
          });
        }
      }
    } catch (error) {
      console.error("Failed to refresh messages:", error);
    }
  },
}));

