import httpx
from typing import AsyncGenerator
from app.config import get_settings

settings = get_settings()

DIFY_API_KEY = "app-GoSxJtSt9WHXAzd0SvGbGRMw"
DIFY_API_URL = "https://api.dify.ai/v1"


class DifyService:
    def __init__(self):
        self.api_key = DIFY_API_KEY
        self.api_url = DIFY_API_URL

    async def stream_chat(
        self,
        query: str,
        user_id: str,
        conversation_id: str = None,
        files: list = None,
    ) -> AsyncGenerator[dict, None]:
        """
        Stream chat response from Dify API
        
        Args:
            query: User's question
            user_id: User identifier
            conversation_id: Optional Dify conversation ID for continuity
            files: Optional list of file objects to include in the request
        """
        url = f"{self.api_url}/chat-messages"
        
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        
        # inputsにfileを含める形式
        inputs = {}
        if files:
            inputs["file"] = files
            inputs["sys.files"] = []
        
        payload = {
            "inputs": inputs,
            "query": query,
            "response_mode": "streaming",
            "user": user_id,
        }
        
        if conversation_id:
            payload["conversation_id"] = conversation_id

        async with httpx.AsyncClient(timeout=60.0) as client:
            async with client.stream(
                "POST",
                url,
                headers=headers,
                json=payload,
            ) as response:
                response.raise_for_status()
                
                async for line in response.aiter_lines():
                    if line.startswith("data: "):
                        data = line[6:]  # Remove "data: " prefix
                        if data.strip():
                            yield data

    async def get_conversation_messages(
        self,
        conversation_id: str,
        user_id: str,
    ) -> dict:
        """Get conversation history from Dify"""
        url = f"{self.api_url}/messages"
        
        headers = {
            "Authorization": f"Bearer {self.api_key}",
        }
        
        params = {
            "conversation_id": conversation_id,
            "user": user_id,
            "limit": 100,
        }

        async with httpx.AsyncClient() as client:
            response = await client.get(url, headers=headers, params=params)
            response.raise_for_status()
            return response.json()

