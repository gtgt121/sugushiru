// Python APIクライアント
export class APIClient {
  private baseUrl: string
  private token: string | null = null

  constructor() {
    this.baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
  }

  setToken(token: string) {
    this.token = token
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      ...options.headers,
    }

    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers,
    })

    if (!response.ok) {
      throw new Error(`API Error: ${response.status} ${response.statusText}`)
    }

    return response.json()
  }

  // 認証
  async verifyToken(token: string) {
    return this.request("/auth/verify", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
  }

  async getUserInfo() {
    return this.request("/auth/user")
  }

  // 資料
  async getDocuments(teamId: string) {
    return this.request(`/documents?teamId=${teamId}`)
  }

  async uploadDocument(formData: FormData) {
    // FormDataの場合はContent-Typeヘッダーを削除
    return fetch(`${this.baseUrl}/documents/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
      body: formData,
    }).then((res) => res.json())
  }

  async deleteDocument(id: string) {
    return this.request(`/documents/${id}`, {
      method: "DELETE",
    })
  }

  // チャット
  async sendMessage(conversationId: string, message: string, documentIds: string[]) {
    // ストリーミング対応
    return fetch(`${this.baseUrl}/chat/message`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        conversation_id: conversationId,
        message,
        document_ids: documentIds,
      }),
    })
  }

  async getConversationHistory(conversationId: string) {
    return this.request(`/chat/history?conversation_id=${conversationId}`)
  }

  async searchConversations(query: string) {
    return this.request(`/chat/search?q=${encodeURIComponent(query)}`)
  }

  // チーム
  async createTeam(data: { name: string; description: string }) {
    return this.request("/teams", {
      method: "POST",
      body: JSON.stringify(data),
    })
  }

  async getTeams() {
    return this.request("/teams")
  }

  async inviteMember(teamId: string, email: string, role: string, position: string, department: string) {
    return this.request(`/teams/${teamId}/invite`, {
      method: "POST",
      body: JSON.stringify({ email, role, position, department }),
    })
  }
}

// シングルトンインスタンス
export const apiClient = new APIClient()
