import { create } from "zustand";

interface Document {
  id: string;
  name: string;
  fileType: string;
  fileSize: number;
  uploadedBy: string;
  uploadedAt: string;
  teamId: string;
  url: string;
}

type DocumentViewType = "personal" | "team";

interface DocumentState {
  documents: Document[];
  loading: boolean;
  uploading: boolean;
  viewType: DocumentViewType;
  setDocuments: (documents: Document[]) => void;
  setViewType: (viewType: DocumentViewType) => void;
  fetchDocuments: (teamId?: string, personal?: boolean) => Promise<void>;
  uploadDocument: (file: File, teamId?: string, personal?: boolean) => Promise<void>;
  deleteDocument: (documentId: string) => Promise<void>;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const useDocumentStore = create<DocumentState>((set, get) => ({
  documents: [],
  loading: false,
  uploading: false,
  viewType: "team",

  setDocuments: (documents) => set({ documents }),
  setViewType: (viewType) => set({ viewType }),

  fetchDocuments: async (teamId?: string, personal: boolean = false) => {
    set({ loading: true });
    try {
      let url = `${API_URL}/api/documents?`;
      if (personal) {
        url += "personal=true";
      } else if (teamId && teamId !== "") {
        url += `team_id=${teamId}`;
      } else {
        set({ documents: [], loading: false });
        return;
      }
      
      const res = await fetch(url, {
        credentials: "include",
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error(`Failed to fetch documents: ${res.status} ${errorText}`);
        throw new Error(`HTTP ${res.status}: ${errorText}`);
      }
      
      const documents = await res.json();
      set({ documents });
    } catch (error) {
      console.error("Failed to fetch documents:", error);
      // エラー時も空配列を設定してUIが壊れないようにする
      set({ documents: [] });
    } finally {
      set({ loading: false });
    }
  },

  uploadDocument: async (file: File, teamId?: string, personal: boolean = false) => {
    set({ uploading: true });
    try {
      const formData = new FormData();
      formData.append("file", file);
      
      // 個人の資料の場合、team_idとして"personal"を送信（バックエンドでuser_idと組み合わせる）
      if (personal) {
        formData.append("team_id", "personal");
        formData.append("personal", "true");
      } else if (teamId) {
        formData.append("team_id", teamId);
      } else {
        throw new Error("teamIdまたはpersonalフラグが必要です");
      }

      const res = await fetch(`${API_URL}/api/documents/upload`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      if (res.ok) {
        const newDocument = await res.json();
        set((state) => ({
          documents: [...state.documents, newDocument],
        }));
        // アップロード後に資料一覧を再取得（現在のビュータイプに応じて）
        const state = get();
        if (state.viewType === "personal") {
          await get().fetchDocuments(undefined, true);
        } else if (teamId) {
          await get().fetchDocuments(teamId, false);
        }
      } else {
        const errorText = await res.text();
        console.error(`Failed to upload document: ${res.status} ${errorText}`);
        let errorMessage = `アップロードに失敗しました (HTTP ${res.status})`;
        try {
          const errorData = JSON.parse(errorText);
          if (errorData.detail) {
            // 日本語のエラーメッセージが含まれている場合はそれを使用
            if (errorData.detail.includes("Google Cloud Storage") || errorData.detail.includes("権限")) {
              errorMessage = errorData.detail;
            } else {
              errorMessage = `アップロードに失敗しました: ${errorData.detail}`;
            }
          }
        } catch {
          // JSONパースに失敗した場合は元のエラーテキストを使用
          errorMessage = `アップロードに失敗しました: ${errorText.substring(0, 200)}`;
        }
        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error("Failed to upload document:", error);
      throw error;
    } finally {
      set({ uploading: false });
    }
  },

  deleteDocument: async (documentId: string) => {
    try {
      const res = await fetch(`${API_URL}/api/documents/${documentId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (res.ok) {
        set((state) => ({
          documents: state.documents.filter((doc) => doc.id !== documentId),
        }));
      } else {
        const errorText = await res.text();
        console.error(`Failed to delete document: ${res.status} ${errorText}`);
        throw new Error(`削除に失敗しました: ${errorText}`);
      }
    } catch (error) {
      console.error("Failed to delete document:", error);
      throw error;
    }
  },
}));

