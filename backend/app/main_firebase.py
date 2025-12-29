from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from typing import AsyncGenerator, Optional, List
import json
import asyncio
from datetime import datetime

from app.config import get_settings
from app.firebase_config import initialize_firebase, get_firestore_db
from app.firebase_models import (
    FirebaseUser, FirebaseOrganization, FirebaseTeam, FirebaseTeamMember,
    FirebaseDocument, FirebaseConversation, FirebaseMessage, FirebaseTeamInvitation,
    FirebaseTypingIndicator
)
from app.services.storage import StorageService
from app.services.dify import DifyService
from app.schemas import (
    TeamCreate, TeamResponse, DocumentResponse,
    ConversationCreate, ConversationResponse,
    ChatRequest, TeamMemberResponse, TeamMemberInvite, TeamMemberRemove,
    UserResponse,
)

settings = get_settings()

# Firebase初期化
initialize_firebase()

app = FastAPI(title="スグシル API (Firebase)", version="2.0.0")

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
dify_service = DifyService()


async def get_current_user(request: Request) -> FirebaseUser:
    """Get current authenticated user from WorkOS or fallback to test user"""
    db = get_firestore_db()
    users_ref = db.collection('users')
    orgs_ref = db.collection('organizations')
    
    # WorkOSのクッキーからユーザー情報を取得
    user_cookie = request.cookies.get("user")
    
    # デバッグ: クッキーの存在を確認
    print(f"[DEBUG] get_current_user: user_cookie exists: {user_cookie is not None}")
    if user_cookie:
        print(f"[DEBUG] user_cookie value (first 100 chars): {user_cookie[:100] if len(user_cookie) > 100 else user_cookie}")
    
    if user_cookie:
        try:
            import json
            from urllib.parse import unquote
            
            # クッキーがURLエンコードされている場合はデコード
            decoded_cookie = unquote(user_cookie)
            workos_user_data = json.loads(decoded_cookie)
            
            print(f"[DEBUG] Parsed WorkOS user data: email={workos_user_data.get('email')}, id={workos_user_data.get('id')}")
            
            # WorkOSから取得したユーザー情報
            email = workos_user_data.get("email")
            workos_user_id = workos_user_data.get("id")
            first_name = workos_user_data.get("firstName")
            last_name = workos_user_data.get("lastName")
            organization_id = workos_user_data.get("organizationId")
            
            if not email:
                raise ValueError("Email not found in WorkOS user data")
            
            # 既存ユーザーを検索
            query = users_ref.where('email', '==', email).limit(1)
            existing_users = list(query.stream())
            
            if existing_users:
                # 既存ユーザーを返す
                user_data = existing_users[0].to_dict()
                user_data['id'] = existing_users[0].id
                user = FirebaseUser(**user_data)
                
                # 既存ユーザーでも、招待中のメンバーエントリを更新
                members_ref = db.collection('team_members')
                pending_members = list(members_ref.where('email', '==', user.email).where('user_id', '==', '').stream())
                for pending_member_doc in pending_members:
                    pending_member_data = pending_member_doc.to_dict()
                    team_id = pending_member_data.get('team_id')
                    if team_id:
                        print(f"[DEBUG] Updating pending member for existing user: {user.id} in team {team_id}")
                        pending_member_doc.reference.update({
                            'user_id': user.id,
                            'email': None
                        })
            else:
                # 新規ユーザーを作成
                # 組織を取得または作成
                org_id = None
                if organization_id:
                    # WorkOSの組織IDで検索
                    org_query = orgs_ref.where('firebase_org_id', '==', organization_id).limit(1)
                    orgs = list(org_query.stream())
                    if orgs:
                        org_id = orgs[0].id
                
                if not org_id:
                    # デフォルト組織を作成
                    org = FirebaseOrganization(
                        name=f"Organization for {email}",
                        firebase_org_id=organization_id or f"org_{workos_user_id}"
                    )
                    org_ref = orgs_ref.document(org.id)
                    org_ref.set(org.to_dict())
                    org_id = org.id
                
                # ユーザーを作成
                user = FirebaseUser(
                    email=email,
                    first_name=first_name,
                    last_name=last_name,
                    firebase_uid=workos_user_id,
                    organization_id=org_id
                )
                user_ref = users_ref.document(user.id)
                user_ref.set(user.to_dict())
            
            # 招待を確認して自動的にメンバーに追加
            invitations_ref = db.collection('team_invitations')
            pending_invitations = list(invitations_ref.where('email', '==', user.email).where('accepted', '==', False).stream())
            
            members_ref = db.collection('team_members')
            for inv_doc in pending_invitations:
                inv_data = inv_doc.to_dict()
                team_id = inv_data['team_id']
                
                # 既にメンバーでないか確認（user_idで）
                existing_member = list(members_ref.where('team_id', '==', team_id).where('user_id', '==', user.id).stream())
                
                # 招待中のメンバー（user_idが空文字列）がいるか確認
                pending_member = list(members_ref.where('team_id', '==', team_id).where('email', '==', user.email).where('user_id', '==', '').stream())
                
                if pending_member:
                    # 招待中のメンバーエントリのuser_idを更新
                    print(f"[DEBUG] Updating pending member with user_id: {user.id} for team {team_id}")
                    pending_member[0].reference.update({
                        'user_id': user.id,
                        'email': None  # emailフィールドは不要になったので削除
                    })
                elif not existing_member:
                    # メンバーとして追加（招待中のエントリがない場合）
                    print(f"[DEBUG] Adding new member with user_id: {user.id} for team {team_id}")
                    member = FirebaseTeamMember(
                        team_id=team_id,
                        user_id=user.id,
                        role=inv_data.get('role', 'member')
                    )
                    member_ref = members_ref.document(member.id)
                    member_ref.set(member.to_dict())
                
                # 招待を承認済みにマーク
                inv_doc.reference.update({'accepted': True})
            
            return user
            
        except Exception as e:
            print(f"Error parsing WorkOS user cookie: {e}")
            # エラーが発生した場合はテストユーザーにフォールバック
    
    # フォールバック: テストユーザーを取得または作成（開発用）
    query = users_ref.where('email', '==', 'test@example.com').limit(1)
    users = list(query.stream())
    
    if users:
        user_data = users[0].to_dict()
        user_data['id'] = users[0].id
        user = FirebaseUser(**user_data)
        
        # 既存ユーザーでも、そのメールアドレスに関連する未承認の招待を確認して自動的にメンバーに追加
        invitations_ref = db.collection('team_invitations')
        pending_invitations = list(invitations_ref.where('email', '==', user.email).where('accepted', '==', False).stream())
        
        members_ref = db.collection('team_members')
        for inv_doc in pending_invitations:
            inv_data = inv_doc.to_dict()
            team_id = inv_data['team_id']
            
            # 既にメンバーでないか確認
            existing_member = list(members_ref.where('team_id', '==', team_id).where('user_id', '==', user.id).stream())
            if not existing_member:
                # メンバーとして追加
                member = FirebaseTeamMember(
                    team_id=team_id,
                    user_id=user.id,
                    role=inv_data.get('role', 'member')
                )
                member_ref = members_ref.document(member.id)
                member_ref.set(member.to_dict())
            
            # 招待を承認済みにマーク
            inv_doc.reference.update({'accepted': True})
        
        return user
    
    # 組織を作成
    org_query = orgs_ref.where('name', '==', 'Test Organization').limit(1)
    orgs = list(org_query.stream())
    
    if orgs:
        org_id = orgs[0].id
    else:
        org = FirebaseOrganization(name="Test Organization")
        org_ref = orgs_ref.document(org.id)
        org_ref.set(org.to_dict())
        org_id = org.id
    
    # ユーザーを作成
    user = FirebaseUser(
        email="test@example.com",
        first_name="Test",
        last_name="User",
        organization_id=org_id
    )
    user_ref = users_ref.document(user.id)
    user_ref.set(user.to_dict())
    
    # ユーザー作成時に、そのメールアドレスに関連する招待を確認して自動的にメンバーに追加
    invitations_ref = db.collection('team_invitations')
    pending_invitations = list(invitations_ref.where('email', '==', user.email).where('accepted', '==', False).stream())
    
    members_ref = db.collection('team_members')
    for inv_doc in pending_invitations:
        inv_data = inv_doc.to_dict()
        team_id = inv_data['team_id']
        
        # 既にメンバーでないか確認
        existing_member = list(members_ref.where('team_id', '==', team_id).where('user_id', '==', user.id).stream())
        if not existing_member:
            # メンバーとして追加
            member = FirebaseTeamMember(
                team_id=team_id,
                user_id=user.id,
                role=inv_data.get('role', 'member')
            )
            member_ref = members_ref.document(member.id)
            member_ref.set(member.to_dict())
        
        # 招待を承認済みにマーク
        inv_doc.reference.update({'accepted': True})
    
    return user


# Health check
@app.get("/health")
async def health_check():
    return {"status": "healthy", "database": "firebase"}


# Team endpoints
@app.get("/api/teams", response_model=List[TeamResponse])
async def get_teams(current_user: FirebaseUser = Depends(get_current_user)):
    """Get all teams for current user"""
    db = get_firestore_db()
    
    # チームメンバーから所属チームを取得
    members_ref = db.collection('team_members')
    query = members_ref.where('user_id', '==', current_user.id)
    members = list(query.stream())
    
    team_ids = [m.to_dict()['team_id'] for m in members]
    
    if not team_ids:
        return []
    
    # チーム情報を取得
    teams = []
    teams_ref = db.collection('teams')
    for team_id in team_ids:
        team_doc = teams_ref.document(team_id).get()
        if team_doc.exists:
            team_data = team_doc.to_dict()
            
            # メンバー数を取得
            member_count = len(list(members_ref.where('team_id', '==', team_id).stream()))
            
            teams.append(TeamResponse(
                id=team_doc.id,
                name=team_data['name'],
                description=team_data.get('description'),
                createdAt=team_data['created_at'],
                memberCount=member_count
            ))
    
    return teams


@app.post("/api/teams", response_model=TeamResponse)
async def create_team(
    team_data: TeamCreate,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Create a new team"""
    db = get_firestore_db()
    
    # チームを作成
    team = FirebaseTeam(
        name=team_data.name,
        description=team_data.description,
        organization_id=current_user.organization_id
    )
    
    teams_ref = db.collection('teams')
    team_ref = teams_ref.document(team.id)
    team_ref.set(team.to_dict())
    
    # 作成者をオーナーとして追加
    # current_user.idがFirebaseのドキュメントIDであることを確認
    print(f"Creating team member with user_id: {current_user.id}, email: {current_user.email}, first_name: {current_user.first_name}, last_name: {current_user.last_name}")
    
    member = FirebaseTeamMember(
        team_id=team.id,
        user_id=current_user.id,  # これはFirebaseのユーザードキュメントIDである必要がある
        role="owner"
    )
    
    members_ref = db.collection('team_members')
    member_ref = members_ref.document(member.id)
    member_ref.set(member.to_dict())
    
    # デバッグ: 保存されたメンバー情報を確認
    saved_member = member_ref.get()
    if saved_member.exists:
        print(f"Saved team member: {saved_member.to_dict()}")
    
    return TeamResponse(
        id=team.id,
        name=team.name,
        description=team.description,
        createdAt=team.created_at.isoformat(),
        memberCount=1
    )


@app.delete("/api/teams/{team_id}")
async def delete_team(
    team_id: str,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Delete a team"""
    db = get_firestore_db()
    
    # チームの存在確認
    team_ref = db.collection('teams').document(team_id)
    team_doc = team_ref.get()
    if not team_doc.exists:
        raise HTTPException(status_code=404, detail="Team not found")
    
    # 現在のユーザーがオーナーか確認
    members_ref = db.collection('team_members')
    member_query = members_ref.where('team_id', '==', team_id).where('user_id', '==', current_user.id)
    members = list(member_query.stream())
    
    if not members:
        raise HTTPException(status_code=403, detail="Not a member of this team")
    
    member_role = members[0].to_dict().get('role', 'member')
    if member_role != 'owner':
        raise HTTPException(status_code=403, detail="Only team owners can delete teams")
    
    # チームに関連するデータを削除
    # 1. メンバーを削除
    all_members = list(members_ref.where('team_id', '==', team_id).stream())
    for member_doc in all_members:
        member_doc.reference.delete()
    
    # 2. ドキュメントを削除（必要に応じて）
    # documents_ref = db.collection('documents')
    # documents = list(documents_ref.where('team_id', '==', team_id).stream())
    # for doc in documents:
    #     doc.reference.delete()
    
    # 3. 会話を削除（必要に応じて）
    # conversations_ref = db.collection('conversations')
    # conversations = list(conversations_ref.where('team_id', '==', team_id).stream())
    # for conv in conversations:
    #     conv.reference.delete()
    
    # 4. チームを削除
    team_ref.delete()
    
    return {"success": True}


# User endpoints
@app.get("/api/user/me", response_model=UserResponse)
async def get_current_user_info(
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Get current user information"""
    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        firstName=current_user.first_name,
        lastName=current_user.last_name,
        organizationId=current_user.organization_id
    )


@app.get("/api/debug/user")
async def debug_user_info(
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Debug endpoint to check user information"""
    db = get_firestore_db()
    
    # 現在のユーザー情報
    user_info = {
        "current_user": {
            "id": current_user.id,
            "email": current_user.email,
            "first_name": current_user.first_name,
            "last_name": current_user.last_name,
            "organization_id": current_user.organization_id,
            "firebase_uid": current_user.firebase_uid
        }
    }
    
    # Firestoreから直接取得
    users_ref = db.collection('users')
    user_doc = users_ref.document(current_user.id).get()
    
    if user_doc.exists:
        user_info["firestore_user"] = user_doc.to_dict()
        user_info["firestore_user"]["doc_id"] = user_doc.id
    else:
        user_info["firestore_user"] = "NOT FOUND"
    
    # emailで検索
    email_query = users_ref.where('email', '==', current_user.email).limit(1)
    email_users = list(email_query.stream())
    if email_users:
        user_info["email_search"] = {
            "found": True,
            "doc_id": email_users[0].id,
            "data": email_users[0].to_dict()
        }
    else:
        user_info["email_search"] = {"found": False}
    
    return user_info


# Team member endpoints
@app.get("/api/teams/{team_id}/members", response_model=List[TeamMemberResponse])
async def get_team_members(
    team_id: str,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Get all members of a team"""
    db = get_firestore_db()
    
    # チームの存在確認
    team_ref = db.collection('teams').document(team_id)
    team_doc = team_ref.get()
    if not team_doc.exists:
        raise HTTPException(status_code=404, detail="Team not found")
    
    # メンバーを取得
    members_ref = db.collection('team_members')
    members_query = members_ref.where('team_id', '==', team_id)
    members = list(members_query.stream())
    
    result = []
    users_ref = db.collection('users')
    
    for member_doc in members:
        member_data = member_doc.to_dict()
        user_id = member_data.get('user_id', '')
        email = member_data.get('email', '')
        
        print(f"[DEBUG] Looking up user for member: user_id={user_id}, email={email}, team_id={team_id}")
        
        # user_idが空文字列の場合は招待中（アカウント未作成）
        if not user_id or user_id == "":
            # メールアドレスから情報を表示
            if email:
                result.append(TeamMemberResponse(
                    id=member_doc.id,
                    email=email,
                    firstName=None,
                    lastName=None,
                    role=member_data.get('role', 'member'),
                    joinedAt=member_data.get('joined_at', ''),
                    isPending=True
                ))
                print(f"[DEBUG] Added pending member: {email}")
            continue
        
        # ユーザー情報を取得（まずドキュメントIDで試す）
        user_doc = users_ref.document(user_id).get()
        user_data = None
        
        if user_doc.exists:
            user_data = user_doc.to_dict()
            user_data['id'] = user_doc.id
            print(f"[DEBUG] Found user by document ID: email={user_data.get('email')}, name={user_data.get('first_name')} {user_data.get('last_name')}")
        else:
            # ドキュメントIDで見つからない場合、すべてのユーザーを検索してマッチするものを探す
            print(f"[DEBUG] User document not found for user_id: {user_id}, searching all users...")
            
            # すべてのユーザーを取得して、user_idと一致するものを探す
            # これは非効率だが、デバッグ用
            all_users = list(users_ref.stream())
            found_user = None
            
            for u in all_users:
                u_data = u.to_dict()
                u_id = u.id
                # user_idがドキュメントIDと一致するか、またはemailと一致するか確認
                if u_id == user_id or u_data.get('email') == user_id:
                    found_user = u
                    break
            
            if found_user:
                user_data = found_user.to_dict()
                user_data['id'] = found_user.id
                print(f"[DEBUG] Found user by search: email={user_data.get('email')}, name={user_data.get('first_name')} {user_data.get('last_name')}")
            else:
                print(f"[ERROR] User not found for user_id: {user_id} in team {team_id}")
                # ユーザーが見つからない場合はスキップ
                continue
        
        # ユーザー情報が正しく取得できた場合のみ追加
        if user_data:
            result.append(TeamMemberResponse(
                id=member_doc.id,
                email=user_data.get('email', ''),
                firstName=user_data.get('first_name'),
                lastName=user_data.get('last_name'),
                role=member_data.get('role', 'member'),
                joinedAt=member_data.get('joined_at', ''),
                isPending=False
            ))
    
    return result


@app.post("/api/teams/{team_id}/members/invite")
async def invite_team_member(
    team_id: str,
    invite_data: TeamMemberInvite,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Invite a member to a team by email"""
    print(f"[DEBUG] invite_team_member: team_id={team_id}, email={invite_data.email}, role={invite_data.role}, current_user={current_user.email}")
    db = get_firestore_db()
    
    # チームの存在確認
    team_ref = db.collection('teams').document(team_id)
    team_doc = team_ref.get()
    if not team_doc.exists:
        print(f"[ERROR] Team not found: {team_id}")
        raise HTTPException(status_code=404, detail="Team not found")
    
    # 既にメンバーかどうか確認
    users_ref = db.collection('users')
    user_query = users_ref.where('email', '==', invite_data.email).limit(1)
    existing_users = list(user_query.stream())
    
    print(f"[DEBUG] Existing users found: {len(existing_users)}")
    
    members_ref = db.collection('team_members')
    
    if existing_users:
        # 既存ユーザーの場合、直接メンバーに追加
        user_id = existing_users[0].id
        existing_member = list(members_ref.where('team_id', '==', team_id).where('user_id', '==', user_id).stream())
        
        if not existing_member:
            print(f"[DEBUG] Adding existing user {user_id} to team {team_id}")
            member = FirebaseTeamMember(
                team_id=team_id,
                user_id=user_id,
                role=invite_data.role
            )
            member_ref = members_ref.document(member.id)
            member_ref.set(member.to_dict())
            print(f"[DEBUG] Member added successfully")
        else:
            print(f"[DEBUG] User {user_id} is already a member of team {team_id}")
    else:
        # 新規ユーザーの場合、メンバーとして追加（user_idは空文字列、emailにメールアドレスを保存）
        # 既に同じメールアドレスで招待中のメンバーがいるか確認
        existing_pending = list(members_ref.where('team_id', '==', team_id).where('email', '==', invite_data.email).where('user_id', '==', '').stream())
        
        if not existing_pending:
            print(f"[DEBUG] Adding pending member (invitation) for new user: {invite_data.email}")
            member = FirebaseTeamMember(
                team_id=team_id,
                user_id="",  # アカウント未作成の場合は空文字列
                email=invite_data.email,
                role=invite_data.role
            )
            member_ref = members_ref.document(member.id)
            member_ref.set(member.to_dict())
            
            # 招待情報も作成（アカウント作成時の自動追加用）
            invitation = FirebaseTeamInvitation(
                team_id=team_id,
                email=invite_data.email,
                role=invite_data.role,
                invited_by=current_user.id
            )
            invitations_ref = db.collection('team_invitations')
            inv_ref = invitations_ref.document(invitation.id)
            inv_ref.set(invitation.to_dict())
            print(f"[DEBUG] Pending member and invitation created successfully")
        else:
            print(f"[DEBUG] Pending member with email {invite_data.email} already exists for team {team_id}")
    
    return {"success": True, "message": "Member invited successfully"}


@app.delete("/api/teams/{team_id}/members/{member_id}")
async def remove_team_member(
    team_id: str,
    member_id: str,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Remove a member from a team"""
    db = get_firestore_db()
    
    # チームの存在確認
    team_ref = db.collection('teams').document(team_id)
    team_doc = team_ref.get()
    if not team_doc.exists:
        raise HTTPException(status_code=404, detail="Team not found")
    
    # メンバーを取得
    member_ref = db.collection('team_members').document(member_id)
    member_doc = member_ref.get()
    
    if not member_doc.exists:
        raise HTTPException(status_code=404, detail="Member not found")
    
    member_data = member_doc.to_dict()
    
    # チームIDが一致するか確認
    if member_data.get('team_id') != team_id:
        raise HTTPException(status_code=400, detail="Member does not belong to this team")
    
    # 自分自身を削除しようとしている場合は許可
    # オーナーを削除しようとしている場合は、他のオーナーがいるか確認
    if member_data.get('user_id') != current_user.id:
        # 他のメンバーを削除する場合、権限チェック
        current_member_query = db.collection('team_members').where('team_id', '==', team_id).where('user_id', '==', current_user.id)
        current_members = list(current_member_query.stream())
        if not current_members:
            raise HTTPException(status_code=403, detail="Not a member of this team")
        
        current_member_role = current_members[0].to_dict().get('role', 'member')
        target_member_role = member_data.get('role', 'member')
        
        # オーナーまたは管理者のみが削除可能
        if current_member_role not in ['owner', 'admin']:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        
        # オーナーを削除しようとしている場合、他のオーナーがいるか確認
        if target_member_role == 'owner':
            owners_query = db.collection('team_members').where('team_id', '==', team_id).where('role', '==', 'owner')
            owners = list(owners_query.stream())
            if len(owners) <= 1:
                raise HTTPException(status_code=400, detail="Cannot remove the last owner")
    
    # メンバーを削除
    member_ref.delete()
    
    return {"success": True}


# Document endpoints
@app.get("/api/documents", response_model=List[DocumentResponse])
async def get_documents(
    team_id: str = None,
    personal: bool = False,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Get all documents for a team or personal documents"""
    db = get_firestore_db()
    
    docs_ref = db.collection('documents')
    
    if personal:
        # 個人の資料を取得（現在のユーザーがアップロードしたもの、かつteam_idがpersonal-{user_id}の形式）
        personal_team_id = f"personal-{current_user.id}"
        # uploaded_byでフィルタリングしてから、メモリ内でteam_idもフィルタリング（インデックスエラーを避けるため）
        query = docs_ref.where('uploaded_by', '==', current_user.id)
        all_docs = list(query.stream())
        # メモリ内でteam_idがpersonal-{user_id}のもののみをフィルタリング
        docs = [doc for doc in all_docs if doc.to_dict().get('team_id') == personal_team_id]
        print(f"[DEBUG] Fetching personal documents for user: {current_user.id}, team_id={personal_team_id}, found: {len(docs)} (filtered from {len(all_docs)} total)")
    elif team_id:
        # チームの資料を取得
        query = docs_ref.where('team_id', '==', team_id)
        docs = list(query.stream())
        print(f"[DEBUG] Fetching team documents for team: {team_id}, found: {len(docs)}")
    else:
        # team_idもpersonalも指定されていない場合は空のリストを返す
        return []
    
    # メモリ内でソート
    docs.sort(key=lambda d: d.to_dict().get('uploaded_at', ''), reverse=True)
    
    result = []
    users_ref = db.collection('users')
    
    for doc in docs:
        doc_data = doc.to_dict()
        
        # アップロードユーザー情報を取得
        uploader = users_ref.document(doc_data['uploaded_by']).get()
        uploader_email = uploader.to_dict()['email'] if uploader.exists else "Unknown"
        
        result.append(DocumentResponse(
            id=doc.id,
            name=doc_data['name'],
            fileType=doc_data['file_type'],
            fileSize=doc_data['file_size'],
            uploadedBy=uploader_email,
            uploadedAt=doc_data['uploaded_at'],
            teamId=doc_data['team_id'],
            url=doc_data['url']
        ))
    
    return result


@app.post("/api/documents/upload", response_model=DocumentResponse)
async def upload_document(
    file: UploadFile = File(...),
    team_id: str = Form(...),
    personal: str = Form(None),
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Upload a document to Google Cloud Storage"""
    print(f"[DEBUG] upload_document called: filename={file.filename}, team_id={team_id}, personal={personal}, user_id={current_user.id}")
    
    if not team_id or team_id.strip() == "":
        print(f"[ERROR] team_id is missing or empty: {team_id}")
        raise HTTPException(status_code=400, detail="team_id is required")
    
    db = get_firestore_db()
    
    try:
        # 個人の資料の場合、team_idを"personal-{user_id}"の形式に変換
        is_personal = personal == "true" or team_id == "personal"
        if is_personal:
            team_id = f"personal-{current_user.id}"
            print(f"[DEBUG] Personal document upload: using team_id={team_id}")
        
        # Upload to Google Cloud Storage with user and team organization
        file_content = await file.read()
        print(f"[DEBUG] File read: size={len(file_content)} bytes, content_type={file.content_type}")
        
        gcs_path, url = await storage_service.upload_file(
            file_content,
            file.filename,
            file.content_type,
            user_id=current_user.id,  # ユーザーIDを渡す
            team_id=team_id  # チームIDを渡す（個人の場合は"personal-{user_id}"）
        )
        print(f"[DEBUG] File uploaded to GCS: gcs_path={gcs_path}, url={url}")
        
        # Create document record
        document = FirebaseDocument(
            name=file.filename,
            file_type=file.content_type,
            file_size=len(file_content),
            s3_key="",  # Legacy field, kept empty
            gcs_path=gcs_path,  # Google Cloud Storage path
            url=url,
            team_id=team_id,
            uploaded_by=current_user.id
        )
        
        docs_ref = db.collection('documents')
        doc_ref = docs_ref.document(document.id)
        doc_ref.set(document.to_dict())
        
        print(f"[DEBUG] Document saved to Firestore: id={document.id}, gcs_path={gcs_path}, user_id={current_user.id}, team_id={team_id}")
        
        return DocumentResponse(
            id=document.id,
            name=document.name,
            fileType=document.file_type,
            fileSize=document.file_size,
            uploadedBy=current_user.email,
            uploadedAt=document.uploaded_at.isoformat(),
            teamId=document.team_id,
            url=document.url
        )
    except Exception as e:
        print(f"[ERROR] Failed to upload document: {type(e).__name__}: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Failed to upload document: {str(e)}")


@app.delete("/api/documents/{document_id}")
async def delete_document(
    document_id: str,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Delete a document"""
    db = get_firestore_db()
    
    doc_ref = db.collection('documents').document(document_id)
    doc = doc_ref.get()
    
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Document not found")
    
    doc_data = doc.to_dict()
    
    # Delete from Google Cloud Storage
    # gcs_pathを優先的に使用し、なければs3_keyを使用（後方互換性）
    storage_path = doc_data.get('gcs_path') or doc_data.get('s3_key', '')
    if storage_path:
        await storage_service.delete_file(storage_path)
        print(f"[DEBUG] Deleted file from storage: {storage_path}")
    
    # Delete from Firestore
    doc_ref.delete()
    
    return {"success": True}


# Conversation endpoints
@app.get("/api/conversations", response_model=List[ConversationResponse])
async def get_conversations(
    team_id: str = None,
    chat_type: str = None,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Get all conversations for a team or user"""
    db = get_firestore_db()
    
    convs_ref = db.collection('conversations')
    
    # 個人チャットの場合は、ユーザーIDをteam_idとして使用
    if chat_type == "personal":
        team_id = f"personal-{current_user.id}"
    elif not team_id:
        # team_idが指定されていない場合は、ユーザーの個人チャットを取得
        team_id = f"personal-{current_user.id}"
        chat_type = "personal"
    elif chat_type == "team":
        # チームチャットの場合は、ユーザーがチームのメンバーか確認
        members_ref = db.collection('team_members')
        user_member = list(members_ref.where('team_id', '==', team_id).where('user_id', '==', current_user.id).stream())
        if not user_member:
            # メンバーでない場合は空のリストを返す
            return []
    
    # インデックスエラーを避けるため、まずteam_idでフィルタリング
    query = convs_ref.where('team_id', '==', team_id)
    convs = list(query.stream())
    
    # メモリ内でchat_typeでフィルタリング（インデックス不要）
    if chat_type:
        convs = [c for c in convs if c.to_dict().get('chat_type') == chat_type]
    
    # メモリ内でソート（インデックス不要）
    convs.sort(key=lambda c: c.to_dict().get('updated_at', ''), reverse=True)
    
    result = []
    for conv in convs:
        conv_data = conv.to_dict()
        
        # メッセージを取得（インデックスエラーを避けるため、order_byを使わずメモリ内でソート）
        messages_ref = db.collection('messages')
        msgs_query = messages_ref.where('conversation_id', '==', conv.id)
        msgs = list(msgs_query.stream())
        # メモリ内でソート
        msgs.sort(key=lambda m: m.to_dict().get('created_at', ''))
        
        messages = []
        for msg in msgs:
            msg_data = msg.to_dict()
            timestamp = msg_data['created_at']
            # ISO文字列にZを付けてUTCであることを明示
            if not timestamp.endswith('Z') and '+' not in timestamp and timestamp.count('-') <= 2:
                timestamp = timestamp + 'Z'
            messages.append({
                "id": msg.id,
                "role": msg_data['role'],
                "content": msg_data['content'],
                "timestamp": timestamp
            })

        # タイトルがデフォルトのままなら、最初のユーザ発言から自動生成して補完（既存データ救済）
        try:
            if conv_data.get('title') == "新しい会話" and len(messages) > 0:
                first_user = next((m for m in messages if m.get("role") == "user" and m.get("content")), None)
                if first_user:
                    base = first_user["content"].strip().replace("\n", " ")
                    new_title = base[:15] + ("..." if len(base) > 15 else "")
                    updated_at = datetime.utcnow().isoformat() + 'Z'
                    conv.reference.update({
                        "title": new_title,
                        "updated_at": updated_at,
                    })
                    conv_data["title"] = new_title
        except Exception:
            # タイトル補完が失敗しても一覧取得自体は継続
            pass
        
        # ISO文字列にZを付けてUTCであることを明示
        created_at = conv_data['created_at']
        updated_at = conv_data.get('updated_at', conv_data['created_at'])
        if not created_at.endswith('Z') and '+' not in created_at and created_at.count('-') <= 2:
            created_at = created_at + 'Z'
        if not updated_at.endswith('Z') and '+' not in updated_at and updated_at.count('-') <= 2:
            updated_at = updated_at + 'Z'
        
        result.append(ConversationResponse(
            id=conv.id,
            title=conv_data['title'],
            teamId=conv_data['team_id'],
            chatType=conv_data['chat_type'],
            createdAt=created_at,
            updatedAt=updated_at,
            messages=messages
        ))
    
    return result


@app.post("/api/conversations", response_model=ConversationResponse)
async def create_conversation(
    conv_data: ConversationCreate,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Create a new conversation"""
    db = get_firestore_db()
    
    # 個人チャットの場合は、ユーザーIDをteam_idとして使用
    team_id = conv_data.team_id
    if conv_data.chat_type == "personal":
        # 個人チャットの場合は、ユーザーIDをteam_idとして使用
        team_id = f"personal-{current_user.id}"
    elif conv_data.chat_type == "team":
        # チームチャットの場合は、チームの存在確認とメンバー確認
        if not team_id:
            raise HTTPException(status_code=400, detail="team_id is required for team conversations")
        
        # チームの存在確認
        team_ref = db.collection('teams').document(team_id)
        team_doc = team_ref.get()
        if not team_doc.exists:
            raise HTTPException(status_code=404, detail="Team not found")
        
        # 現在のユーザーがチームのメンバーか確認
        members_ref = db.collection('team_members')
        user_member = list(members_ref.where('team_id', '==', team_id).where('user_id', '==', current_user.id).stream())
        if not user_member:
            raise HTTPException(status_code=403, detail="You are not a member of this team")
        
        print(f"[DEBUG] Creating team conversation: team_id={team_id}, created_by={current_user.id}")
        # チームの全メンバーがこの会話にアクセスできる（team_idでフィルタリングされるため）
    
    conversation = FirebaseConversation(
        title=conv_data.title,
        team_id=team_id,
        chat_type=conv_data.chat_type,
        created_by=current_user.id
    )
    
    convs_ref = db.collection('conversations')
    conv_ref = convs_ref.document(conversation.id)
    conv_ref.set(conversation.to_dict())
    
    print(f"[DEBUG] Conversation created: id={conversation.id}, team_id={team_id}, chat_type={conv_data.chat_type}")
    
    return ConversationResponse(
        id=conversation.id,
        title=conversation.title,
        teamId=conversation.team_id,
        chatType=conversation.chat_type,
        createdAt=conversation.created_at.isoformat(),
        messages=[]
    )


@app.delete("/api/conversations/{conversation_id}")
async def delete_conversation(
    conversation_id: str,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Delete a conversation and all its messages"""
    db = get_firestore_db()
    
    # Get conversation
    conv_ref = db.collection('conversations').document(conversation_id)
    conv_doc = conv_ref.get()
    
    if not conv_doc.exists:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    conv_data = conv_doc.to_dict()
    
    # Check if user has permission (created by user or team member)
    if conv_data.get('created_by') != current_user.id:
        # For team chats, check team membership
        if conv_data.get('chat_type') == 'team':
            # Check if user is a team member
            team_members_ref = db.collection('team_members')
            member_query = team_members_ref.where('team_id', '==', conv_data.get('team_id')).where('user_id', '==', current_user.id)
            members = list(member_query.stream())
            if not members:
                raise HTTPException(status_code=403, detail="Not authorized to delete this conversation")
        else:
            raise HTTPException(status_code=403, detail="Not authorized to delete this conversation")
    
    # Delete all messages in this conversation
    messages_ref = db.collection('messages')
    msgs_query = messages_ref.where('conversation_id', '==', conversation_id)
    messages = list(msgs_query.stream())
    
    for msg in messages:
        msg.reference.delete()
    
    # Delete conversation
    conv_ref.delete()
    
    return {"success": True}


# Chat with Dify SSE
@app.post("/api/chat/dify/stream")
async def chat_dify_stream(
    request: ChatRequest,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Stream chat response using Dify API with SSE"""
    db = get_firestore_db()

    async def generate() -> AsyncGenerator[str, None]:
        try:
            # Get conversation to check if it's personal chat
            conv_ref = db.collection('conversations').document(request.conversation_id)
            conv_doc = conv_ref.get()
            
            if not conv_doc.exists:
                yield f"data: {json.dumps({'error': 'Conversation not found'})}\n\n"
                return
            
            conv_data = conv_doc.to_dict()
            chat_type = conv_data.get('chat_type', 'personal')
            current_title = conv_data.get('title', '新しい会話')
            
            # 最初のメッセージの場合、タイトルを更新
            if current_title == "新しい会話":
                # メッセージの最初の15文字をタイトルにする
                new_title = request.message[:15] + ("..." if len(request.message) > 15 else "")
                conv_ref.update({'title': new_title})
            
            # For personal chat, use conversation-specific Dify conversation ID
            # Each personal conversation can have its own Dify conversation ID
            dify_conv_id = conv_data.get('dify_conversation_id')
            
            # Save user message to Firestore
            user_message = FirebaseMessage(
                conversation_id=request.conversation_id,
                user_id=current_user.id,
                role="user",
                content=request.message
            )
            
            messages_ref = db.collection('messages')
            user_msg_ref = messages_ref.document(user_message.id)
            user_msg_ref.set(user_message.to_dict())
            
            # Get personal documents if this is a personal chat
            files = []
            if chat_type == "personal":
                # Fetch all personal documents for the current user
                personal_team_id = f"personal-{current_user.id}"
                docs_ref = db.collection('documents')
                query = docs_ref.where('uploaded_by', '==', current_user.id).where('team_id', '==', personal_team_id)
                docs = list(query.stream())
                
                # Filter documents based on document_ids if provided
                selected_docs = docs
                if request.document_ids:
                    selected_docs = [doc for doc in docs if doc.id in request.document_ids]
                
                # Convert documents to Dify file format
                for doc in selected_docs:
                    doc_data = doc.to_dict()
                    # Determine file type
                    file_type = "image" if doc_data.get('file_type', '').startswith('image/') else "document"
                    
                    file_obj = {
                        "dify_model_identity": "__dify__file__",
                        "id": None,
                        "tenant_id": "05aa06c0-c31b-41ed-b831-0c418984f810",
                        "type": file_type,
                        "transfer_method": "remote_url",
                        "remote_url": doc_data.get('url', ''),
                        "related_id": doc.id,
                        "filename": doc_data.get('name', ''),
                        "extension": f".{doc_data.get('name', '').split('.')[-1]}" if '.' in doc_data.get('name', '') else "",
                        "mime_type": doc_data.get('file_type', ''),
                        "size": doc_data.get('file_size', 0),
                        "url": doc_data.get('url', '')
                    }
                    files.append(file_obj)
            elif chat_type == "team":
                # Fetch all team documents for the selected team
                team_id = conv_data.get('team_id')
                if team_id:
                    docs_ref = db.collection('documents')
                    # チームの資料を取得（personal-で始まるものは除外）
                    query = docs_ref.where('team_id', '==', team_id)
                    docs = list(query.stream())
                    
                    # personal-で始まるteam_idの資料は除外（個人資料と混同しないように）
                    docs = [doc for doc in docs if not doc.to_dict().get('team_id', '').startswith('personal-')]
                    
                    # Filter documents based on document_ids if provided
                    selected_docs = docs
                    if request.document_ids:
                        selected_docs = [doc for doc in docs if doc.id in request.document_ids]
                    
                    # Convert documents to Dify file format
                    for doc in selected_docs:
                        doc_data = doc.to_dict()
                        # Determine file type
                        file_type = "image" if doc_data.get('file_type', '').startswith('image/') else "document"
                        
                        file_obj = {
                            "dify_model_identity": "__dify__file__",
                            "id": None,
                            "tenant_id": "05aa06c0-c31b-41ed-b831-0c418984f810",
                            "type": file_type,
                            "transfer_method": "remote_url",
                            "remote_url": doc_data.get('url', ''),
                            "related_id": doc.id,
                            "filename": doc_data.get('name', ''),
                            "extension": f".{doc_data.get('name', '').split('.')[-1]}" if '.' in doc_data.get('name', '') else "",
                            "mime_type": doc_data.get('file_type', ''),
                            "size": doc_data.get('file_size', 0),
                            "url": doc_data.get('url', '')
                        }
                        files.append(file_obj)
            
            # Stream from Dify
            full_response = ""
            
            async for data in dify_service.stream_chat(
                query=request.message,
                user_id=current_user.id,
                conversation_id=dify_conv_id,
                files=files if files else None
            ):
                try:
                    parsed = json.loads(data)
                    
                    # Update Dify conversation ID if present
                    if not dify_conv_id and parsed.get("conversation_id"):
                        dify_conv_id = parsed["conversation_id"]
                        # Update conversation-specific Dify conversation ID (both personal and team)
                        updated_at = datetime.utcnow().isoformat() + 'Z'
                        conv_ref.update({
                            'dify_conversation_id': dify_conv_id,
                            'updated_at': updated_at
                        })
                    
                    # Handle different event types
                    event = parsed.get("event")
                    
                    if event == "message" or event == "agent_message":
                        content = parsed.get("answer", "")
                        if content:
                            full_response += content
                            yield f"data: {json.dumps({'event': event, 'answer': content})}\n\n"
                    
                    elif event == "message_end":
                        yield f"data: {json.dumps({'event': 'message_end'})}\n\n"
                    
                    await asyncio.sleep(0.01)
                    
                except json.JSONDecodeError:
                    continue
            
            # Save assistant message to Firestore
            if full_response:
                assistant_message = FirebaseMessage(
                    conversation_id=request.conversation_id,
                    role="assistant",
                    content=full_response
                )
                
                assist_msg_ref = messages_ref.document(assistant_message.id)
                assist_msg_ref.set(assistant_message.to_dict())
                
                # Update conversation timestamp
                updated_at = datetime.utcnow().isoformat() + 'Z'
                conv_ref.update({'updated_at': updated_at})
            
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


# Typing indicator endpoints
@app.post("/api/conversations/{conversation_id}/typing")
async def set_typing_status(
    conversation_id: str,
    is_typing: bool,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Set typing status for a user in a conversation"""
    db = get_firestore_db()
    
    # 会話の存在確認
    conv_ref = db.collection('conversations').document(conversation_id)
    conv_doc = conv_ref.get()
    
    if not conv_doc.exists:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    # タイピング状態を更新
    typing_ref = db.collection('typing_indicators')
    typing_doc_id = f"{conversation_id}_{current_user.id}"
    typing_doc = typing_ref.document(typing_doc_id)
    
    if is_typing:
        typing_indicator = FirebaseTypingIndicator(
            conversation_id=conversation_id,
            user_id=current_user.id,
            user_name=f"{current_user.first_name or ''} {current_user.last_name or ''}".strip() or current_user.email,
            is_typing=True
        )
        typing_doc.set(typing_indicator.to_dict())
    else:
        # タイピングを停止した場合は削除
        typing_doc.delete()
    
    return {"success": True}


@app.get("/api/conversations/{conversation_id}/typing")
async def get_typing_status(
    conversation_id: str,
    current_user: FirebaseUser = Depends(get_current_user)
):
    """Get typing status for all users in a conversation (excluding current user)"""
    db = get_firestore_db()
    
    # 会話の存在確認
    conv_ref = db.collection('conversations').document(conversation_id)
    conv_doc = conv_ref.get()
    
    if not conv_doc.exists:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    # タイピング中のユーザーを取得（現在のユーザーを除く）
    typing_ref = db.collection('typing_indicators')
    typing_query = typing_ref.where('conversation_id', '==', conversation_id).where('is_typing', '==', True)
    typing_docs = list(typing_query.stream())
    
    # 5秒以上更新されていないタイピング状態は削除
    now = datetime.utcnow()
    result = []
    for doc in typing_docs:
        data = doc.to_dict()
        if data['user_id'] != current_user.id:
            updated_at = datetime.fromisoformat(data['updated_at'].replace('Z', '+00:00'))
            if (now - updated_at.replace(tzinfo=None)).total_seconds() < 5:
                result.append({
                    "user_id": data['user_id'],
                    "user_name": data.get('user_name', 'Unknown')
                })
            else:
                # 古いタイピング状態を削除
                doc.reference.delete()
    
    return {"typing_users": result}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

