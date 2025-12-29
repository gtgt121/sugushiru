from pydantic import BaseModel
from typing import List, Optional


class TeamCreate(BaseModel):
    name: str
    description: Optional[str] = None


class TeamResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    createdAt: str
    memberCount: int


class DocumentResponse(BaseModel):
    id: str
    name: str
    fileType: str
    fileSize: int
    uploadedBy: str
    uploadedAt: str
    teamId: str
    url: str


class MessageData(BaseModel):
    id: str
    role: str
    content: str
    timestamp: str


class ConversationCreate(BaseModel):
    team_id: str = ""  # 個人チャットの場合は空文字
    title: str
    chat_type: str = "personal"  # personal or team


class ConversationResponse(BaseModel):
    id: str
    title: str
    teamId: str
    chatType: str
    createdAt: str
    updatedAt: Optional[str] = None
    messages: List[MessageData]


class MessageCreate(BaseModel):
    conversation_id: str
    content: str


class ChatRequest(BaseModel):
    conversation_id: str
    message: str
    document_ids: list[str] = None  # Optional list of document IDs to include


class TeamMemberResponse(BaseModel):
    id: str
    email: str
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    role: str
    joinedAt: str
    isPending: bool = False  # アカウント未作成の場合はTrue


class TeamMemberInvite(BaseModel):
    email: str
    role: str = "member"  # owner, admin, member, viewer


class TeamMemberRemove(BaseModel):
    member_id: str


class UserResponse(BaseModel):
    id: str
    email: str
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    organizationId: Optional[str] = None

