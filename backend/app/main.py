from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import AsyncGenerator, Optional, List
import json
import asyncio
from datetime import datetime

from app.config import get_settings
from app.database import get_db, engine, Base
from app.models import User, Team, TeamMember, Document, Conversation, Message
from app.services.storage import StorageService
from app.services.ai import AIService
from app.services.document_processor import DocumentProcessor
from app.services.auth import get_current_user
from app.services.dify import DifyService
from app.schemas import (
    TeamCreate,
    TeamResponse,
    DocumentResponse,
    ConversationCreate,
    ConversationResponse,
    MessageCreate,
    ChatRequest,
)

settings = get_settings()

app = FastAPI(title="スグシル API", version="1.0.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
storage_service = StorageService()
ai_service = AIService()
document_processor = DocumentProcessor()
dify_service = DifyService()


@app.on_event("startup")
async def startup():
    """Initialize database tables"""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


# Health check
@app.get("/health")
async def health_check():
    return {"status": "healthy"}


# Team endpoints
@app.get("/api/teams", response_model=List[TeamResponse])
async def get_teams(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all teams for current user"""
    result = await db.execute(
        select(Team)
        .join(TeamMember)
        .where(TeamMember.user_id == current_user.id)
    )
    teams = result.scalars().all()

    return [
        TeamResponse(
            id=team.id,
            name=team.name,
            description=team.description,
            createdAt=team.created_at.isoformat(),
            memberCount=len(team.members),
        )
        for team in teams
    ]


@app.post("/api/teams", response_model=TeamResponse)
async def create_team(
    team_data: TeamCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new team"""
    team = Team(
        name=team_data.name,
        description=team_data.description,
        organization_id=current_user.organization_id,
    )
    db.add(team)
    await db.flush()

    # Add creator as owner
    member = TeamMember(
        team_id=team.id,
        user_id=current_user.id,
        role="owner",
    )
    db.add(member)
    await db.commit()
    await db.refresh(team)

    return TeamResponse(
        id=team.id,
        name=team.name,
        description=team.description,
        createdAt=team.created_at.isoformat(),
        memberCount=1,
    )


# Document endpoints
@app.get("/api/documents", response_model=List[DocumentResponse])
async def get_documents(
    team_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all documents for a team"""
    result = await db.execute(
        select(Document)
        .where(Document.team_id == team_id)
        .order_by(Document.uploaded_at.desc())
    )
    documents = result.scalars().all()

    return [
        DocumentResponse(
            id=doc.id,
            name=doc.name,
            fileType=doc.file_type,
            fileSize=doc.file_size,
            uploadedBy=doc.uploader.email if doc.uploader else "Unknown",
            uploadedAt=doc.uploaded_at.isoformat(),
            teamId=doc.team_id,
            url=doc.url,
        )
        for doc in documents
    ]


@app.post("/api/documents/upload", response_model=DocumentResponse)
async def upload_document(
    file: UploadFile = File(...),
    team_id: str = None,
    background_tasks: BackgroundTasks = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Upload a document"""
    if not team_id:
        raise HTTPException(status_code=400, detail="team_id is required")

    # Upload to S3
    file_content = await file.read()
    s3_key, url = await storage_service.upload_file(
        file_content,
        file.filename,
        file.content_type,
    )

    # Create document record
    document = Document(
        name=file.filename,
        file_type=file.content_type,
        file_size=len(file_content),
        s3_key=s3_key,
        url=url,
        team_id=team_id,
        uploaded_by=current_user.id,
    )
    db.add(document)
    await db.commit()
    await db.refresh(document)

    # Process document in background
    background_tasks.add_task(
        document_processor.process_document,
        document.id,
        file_content,
        file.content_type,
    )

    return DocumentResponse(
        id=document.id,
        name=document.name,
        fileType=document.file_type,
        fileSize=document.file_size,
        uploadedBy=current_user.email,
        uploadedAt=document.uploaded_at.isoformat(),
        teamId=document.team_id,
        url=document.url,
    )


@app.delete("/api/documents/{document_id}")
async def delete_document(
    document_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a document"""
    result = await db.execute(
        select(Document).where(Document.id == document_id)
    )
    document = result.scalar_one_or_none()

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    # Delete from S3
    await storage_service.delete_file(document.s3_key)

    # Delete from database
    await db.delete(document)
    await db.commit()

    return {"success": True}


# Conversation endpoints
@app.get("/api/conversations", response_model=List[ConversationResponse])
async def get_conversations(
    team_id: str,
    chat_type: str = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all conversations for a team"""
    query = select(Conversation).where(Conversation.team_id == team_id)
    
    if chat_type:
        query = query.where(Conversation.chat_type == chat_type)
    
    result = await db.execute(query.order_by(Conversation.updated_at.desc()))
    conversations = result.scalars().all()

    return [
        ConversationResponse(
            id=conv.id,
            title=conv.title,
            teamId=conv.team_id,
            chatType=conv.chat_type,
            createdAt=conv.created_at.isoformat(),
            messages=[
                {
                    "id": msg.id,
                    "role": msg.role,
                    "content": msg.content,
                    "timestamp": msg.created_at.isoformat(),
                }
                for msg in conv.messages
            ],
        )
        for conv in conversations
    ]


@app.post("/api/conversations", response_model=ConversationResponse)
async def create_conversation(
    conv_data: ConversationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new conversation"""
    conversation = Conversation(
        title=conv_data.title,
        team_id=conv_data.team_id,
        chat_type=conv_data.chat_type,
        created_by=current_user.id,
    )
    db.add(conversation)
    await db.commit()
    await db.refresh(conversation)

    return ConversationResponse(
        id=conversation.id,
        title=conversation.title,
        teamId=conversation.team_id,
        chatType=conversation.chat_type,
        createdAt=conversation.created_at.isoformat(),
        messages=[],
    )


# Chat with Dify SSE
@app.post("/api/chat/dify/stream")
async def chat_dify_stream(
    request: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Stream chat response using Dify API with SSE"""

    async def generate() -> AsyncGenerator[str, None]:
        try:
            # Save user message
            user_message = Message(
                conversation_id=request.conversation_id,
                user_id=current_user.id,
                role="user",
                content=request.message,
            )
            db.add(user_message)
            await db.commit()

            # Get conversation
            result = await db.execute(
                select(Conversation).where(
                    Conversation.id == request.conversation_id
                )
            )
            conversation = result.scalar_one_or_none()

            if not conversation:
                yield f"data: {json.dumps({'error': 'Conversation not found'})}\n\n"
                return

            # Stream from Dify
            full_response = ""
            dify_conv_id = conversation.dify_conversation_id

            async for data in dify_service.stream_chat(
                query=request.message,
                user_id=current_user.id,
                conversation_id=dify_conv_id,
            ):
                try:
                    parsed = json.loads(data)
                    
                    # Update Dify conversation ID if present
                    if not dify_conv_id and parsed.get("conversation_id"):
                        dify_conv_id = parsed["conversation_id"]
                        conversation.dify_conversation_id = dify_conv_id
                        await db.commit()
                    
                    # Handle different event types
                    event = parsed.get("event")
                    
                    if event == "message" or event == "agent_message":
                        content = parsed.get("answer", "")
                        if content:
                            full_response += content
                            yield f"data: {json.dumps({'event': event, 'answer': content})}\n\n"
                    
                    elif event == "message_end":
                        # Message completed
                        yield f"data: {json.dumps({'event': 'message_end'})}\n\n"
                    
                    await asyncio.sleep(0.01)
                    
                except json.JSONDecodeError:
                    continue

            # Save assistant message
            if full_response:
                assistant_message = Message(
                    conversation_id=request.conversation_id,
                    role="assistant",
                    content=full_response,
                )
                db.add(assistant_message)
                await db.commit()

            yield "data: [DONE]\n\n"

        except Exception as e:
            print(f"Dify stream error: {e}")
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# Import Dify chat route - removed exec
# Chat with SSE (legacy)
@app.post("/api/chat/stream")
async def chat_stream(
    request: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Stream chat response using SSE"""

    async def generate() -> AsyncGenerator[str, None]:
        try:
            # Save user message
            user_message = Message(
                conversation_id=request.conversation_id,
                user_id=current_user.id,
                role="user",
                content=request.message,
            )
            db.add(user_message)
            await db.commit()

            # Get conversation and related documents
            result = await db.execute(
                select(Conversation).where(
                    Conversation.id == request.conversation_id
                )
            )
            conversation = result.scalar_one_or_none()

            if not conversation:
                yield f"data: {json.dumps({'error': 'Conversation not found'})}\n\n"
                return

            # Get team documents for context
            doc_result = await db.execute(
                select(Document).where(Document.team_id == conversation.team_id)
            )
            documents = doc_result.scalars().all()

            # Get conversation history
            history = [
                {"role": msg.role, "content": msg.content}
                for msg in conversation.messages[-10:]  # Last 10 messages
            ]

            # Stream AI response
            full_response = ""
            async for chunk in ai_service.stream_chat(
                message=request.message,
                history=history,
                documents=[doc.extracted_text for doc in documents if doc.extracted_text],
            ):
                full_response += chunk
                yield f"data: {json.dumps({'content': chunk})}\n\n"
                await asyncio.sleep(0.01)  # Small delay for smoother streaming

            # Save assistant message
            assistant_message = Message(
                conversation_id=request.conversation_id,
                role="assistant",
                content=full_response,
            )
            db.add(assistant_message)
            await db.commit()

            yield "data: [DONE]\n\n"

        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.app_host,
        port=settings.app_port,
        reload=True,
    )

