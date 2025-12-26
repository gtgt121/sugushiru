from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
import uuid


def generate_id() -> str:
    """Generate a unique ID"""
    return str(uuid.uuid4())


class FirebaseUser(BaseModel):
    """User model for Firestore"""
    id: str = Field(default_factory=generate_id)
    email: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    firebase_uid: Optional[str] = None
    organization_id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    def to_dict(self) -> Dict[str, Any]:
        data = self.model_dump()
        data['created_at'] = self.created_at.isoformat()
        return data


class FirebaseOrganization(BaseModel):
    """Organization model for Firestore"""
    id: str = Field(default_factory=generate_id)
    name: str
    firebase_org_id: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    def to_dict(self) -> Dict[str, Any]:
        data = self.model_dump()
        data['created_at'] = self.created_at.isoformat()
        return data


class FirebaseTeam(BaseModel):
    """Team model for Firestore"""
    id: str = Field(default_factory=generate_id)
    name: str
    description: Optional[str] = None
    organization_id: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    def to_dict(self) -> Dict[str, Any]:
        data = self.model_dump()
        data['created_at'] = self.created_at.isoformat()
        return data


class FirebaseTeamMember(BaseModel):
    """Team member model for Firestore"""
    id: str = Field(default_factory=generate_id)
    team_id: str
    user_id: str  # 空文字列の場合は招待中（アカウント未作成）
    email: Optional[str] = None  # 招待中のメンバーのメールアドレス
    role: str = "member"  # owner, admin, member, viewer
    department: Optional[str] = None
    joined_at: datetime = Field(default_factory=datetime.utcnow)
    
    def to_dict(self) -> Dict[str, Any]:
        data = self.model_dump()
        data['joined_at'] = self.joined_at.isoformat()
        return data


class FirebaseDocument(BaseModel):
    """Document model for Firestore"""
    id: str = Field(default_factory=generate_id)
    name: str
    file_type: str
    file_size: int
    s3_key: str = ""  # Legacy field, kept for backward compatibility
    gcs_path: str = ""  # Google Cloud Storage path
    url: str
    team_id: str
    uploaded_by: str
    uploaded_at: datetime = Field(default_factory=datetime.utcnow)
    processed: bool = False
    
    def to_dict(self) -> Dict[str, Any]:
        data = self.model_dump()
        data['uploaded_at'] = self.uploaded_at.isoformat()
        return data


class FirebaseConversation(BaseModel):
    """Conversation model for Firestore"""
    id: str = Field(default_factory=generate_id)
    title: str
    team_id: str
    chat_type: str = "personal"  # personal or team
    dify_conversation_id: Optional[str] = None
    created_by: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    def to_dict(self) -> Dict[str, Any]:
        data = self.model_dump()
        data['created_at'] = self.created_at.isoformat()
        data['updated_at'] = self.updated_at.isoformat()
        return data


class FirebaseMessage(BaseModel):
    """Message model for Firestore"""
    id: str = Field(default_factory=generate_id)
    conversation_id: str
    user_id: Optional[str] = None
    role: str  # user or assistant
    content: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    def to_dict(self) -> Dict[str, Any]:
        data = self.model_dump()
        data['created_at'] = self.created_at.isoformat()
        return data


class FirebaseTeamInvitation(BaseModel):
    """Team invitation model for Firestore"""
    id: str = Field(default_factory=generate_id)
    team_id: str
    email: str
    role: str = "member"  # owner, admin, member, viewer
    invited_by: str  # user_id of the person who sent the invitation
    created_at: datetime = Field(default_factory=datetime.utcnow)
    accepted: bool = False
    
    def to_dict(self) -> Dict[str, Any]:
        data = self.model_dump()
        data['created_at'] = self.created_at.isoformat()
        return data


class FirebaseTypingIndicator(BaseModel):
    """Typing indicator model for Firestore"""
    conversation_id: str
    user_id: str
    user_name: str
    is_typing: bool
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    def to_dict(self) -> Dict[str, Any]:
        data = self.model_dump()
        data['updated_at'] = self.updated_at.isoformat()
        return data

