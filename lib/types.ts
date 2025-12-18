// ユーザー型定義
export type UserRole = "owner" | "admin" | "member" | "guest"

export interface User {
  id: string
  email: string
  name: string
  avatar?: string
  createdAt: Date
}

// チーム型定義
export interface Team {
  id: string
  name: string
  description: string
  icon?: string
  createdAt: Date
  createdBy: string
}

export interface TeamMember {
  userId: string
  email: string
  name: string
  role: UserRole
  position: string // 役職
  department: string // 部署
  joinedAt: Date
}

// 資料型定義
export type DocumentType = "pdf" | "excel" | "word" | "powerpoint" | "image" | "csv" | "text" | "other"

export interface Document {
  id: string
  teamId: string
  name: string
  type: DocumentType
  size: number
  storageUrl: string
  uploadedBy: string
  uploadedAt: Date
  tags: string[]
  folderId?: string
  department: string
  sharedWith: string[]
  thumbnailUrl?: string
}

// 会話型定義
export type ChatType = "team" | "personal"

export interface Conversation {
  id: string
  teamId: string
  userId: string
  title: string
  createdAt: Date
  updatedAt: Date
  documentIds: string[]
  chatType: ChatType // Added to distinguish team vs personal chat
  isShared?: boolean // Added to indicate if team members can view
}

export interface Message {
  id: string
  conversationId: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  rating?: number
}

// フォルダ型定義
export interface Folder {
  id: string
  teamId: string
  name: string
  parentId?: string
  createdAt: Date
  createdBy: string
}
