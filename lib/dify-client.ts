// Dify APIクライアント
export class DifyClient {
  private apiKey: string
  private baseUrl: string

  constructor(apiKey: string, baseUrl: string) {
    this.apiKey = apiKey
    this.baseUrl = baseUrl
  }

  async sendMessage(params: DifyMessageParams): Promise<DifyMessageResponse> {
    // Server-side only function - do not use on client
    // Use /api/chat endpoint instead
    throw new Error("This function is only for server-side use.")
  }

  async uploadFile(file: File): Promise<DifyFileUploadResponse> {
    // Server-side only function - do not use on client
    // Use /api/upload endpoint instead
    throw new Error("This function is only for server-side use.")
  }
}

// Actual API calls are handled by server-side API routes

export interface DifyMessageParams {
  conversationId?: string
  query: string
  userId: string
  documentIds?: string[]
}

export interface DifyMessageResponse {
  conversationId: string
  answer: string
}

export interface DifyFileUploadResponse {
  id: string
  url: string
}
