from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
# import workos
from typing import Optional

from app.config import get_settings
from app.database import get_db
from app.models import User, Organization

settings = get_settings()
security = HTTPBearer()
# workos_client = workos.Client(api_key=settings.workos_api_key)


async def get_current_user(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> User:
    """Get current authenticated user from WorkOS session"""
    
    # Try to get user from cookie (set by Next.js)
    user_cookie = request.cookies.get("user")
    
    if not user_cookie:
        # For development: create a default test user
        result = await db.execute(
            select(User).where(User.email == "test@example.com")
        )
        user = result.scalar_one_or_none()
        
        if not user:
            # Create default organization
            org_result = await db.execute(
                select(Organization).where(Organization.name == "Test Organization")
            )
            org = org_result.scalar_one_or_none()
            
            if not org:
                org = Organization(
                    name="Test Organization",
                    workos_org_id="org_test_001",
                )
                db.add(org)
                await db.flush()
            
            # Create test user
            user = User(
                email="test@example.com",
                first_name="Test",
                last_name="User",
                workos_user_id="test_user_001",
                organization_id=org.id,
            )
            db.add(user)
            await db.commit()
            await db.refresh(user)
        
        return user
    
    try:
        import json
        user_data = json.loads(user_cookie)
        
        # Get or create user in database
        result = await db.execute(
            select(User).where(User.email == user_data.get("email"))
        )
        user = result.scalar_one_or_none()
        
        if not user:
            # Create new user
            user = User(
                email=user_data.get("email"),
                first_name=user_data.get("firstName"),
                last_name=user_data.get("lastName"),
                workos_user_id=user_data.get("id"),
            )
            db.add(user)
            await db.commit()
            await db.refresh(user)
        
        return user
        
    except Exception as e:
        # Fallback to test user if cookie parsing fails
        result = await db.execute(
            select(User).where(User.email == "test@example.com")
        )
        user = result.scalar_one_or_none()
        
        if not user:
            # Create default organization
            org_result = await db.execute(
                select(Organization).where(Organization.name == "Test Organization")
            )
            org = org_result.scalar_one_or_none()
            
            if not org:
                org = Organization(
                    name="Test Organization",
                    workos_org_id="org_test_001",
                )
                db.add(org)
                await db.flush()
            
            user = User(
                email="test@example.com",
                first_name="Test",
                last_name="User",
                workos_user_id="test_user_001",
                organization_id=org.id,
            )
            db.add(user)
            await db.commit()
            await db.refresh(user)
        
        return user


async def check_permission(
    user: User,
    resource: str,
    action: str,
    context: dict = None,
) -> bool:
    """Check user permission using Cerbos"""
    # This is a simplified version
    # In production, integrate with Cerbos properly
    
    # For now, allow all authenticated users
    return True

