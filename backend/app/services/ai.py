from typing import List, AsyncGenerator
import openai
from anthropic import AsyncAnthropic
from app.config import get_settings

settings = get_settings()


class AIService:
    def __init__(self):
        self.openai_client = None
        self.anthropic_client = None

        if settings.openai_api_key:
            openai.api_key = settings.openai_api_key
            self.openai_client = openai

        if settings.anthropic_api_key:
            self.anthropic_client = AsyncAnthropic(api_key=settings.anthropic_api_key)

    async def stream_chat(
        self,
        message: str,
        history: List[dict],
        documents: List[str] = None,
    ) -> AsyncGenerator[str, None]:
        """Stream chat response from AI"""

        # Build context from documents
        context = ""
        if documents:
            context = "\n\n以下は参考資料の内容です:\n\n"
            for i, doc in enumerate(documents[:5]):  # Limit to 5 documents
                if doc:
                    context += f"[資料 {i+1}]\n{doc[:2000]}\n\n"  # Limit each doc to 2000 chars

        # Build messages
        messages = []
        
        # System message with context
        system_message = """あなたは資料を理解し、質問に答えるAIアシスタントです。
        提供された資料の内容に基づいて、正確で役立つ回答を提供してください。
        資料に情報がない場合は、その旨を明確に伝えてください。"""
        
        if context:
            system_message += f"\n\n{context}"

        messages.append({"role": "system", "content": system_message})

        # Add conversation history
        for msg in history:
            messages.append({"role": msg["role"], "content": msg["content"]})

        # Add current message
        messages.append({"role": "user", "content": message})

        # Stream response from OpenAI (preferred) or Anthropic
        if self.openai_client:
            async for chunk in self._stream_openai(messages):
                yield chunk
        elif self.anthropic_client:
            async for chunk in self._stream_anthropic(messages):
                yield chunk
        else:
            # Fallback: simple echo response
            yield "申し訳ございません。AIサービスが設定されていません。"

    async def _stream_openai(self, messages: List[dict]) -> AsyncGenerator[str, None]:
        """Stream from OpenAI"""
        try:
            response = await self.openai_client.ChatCompletion.acreate(
                model="gpt-4",
                messages=messages,
                stream=True,
                temperature=0.7,
            )

            async for chunk in response:
                if chunk.choices[0].delta.get("content"):
                    yield chunk.choices[0].delta.content
        except Exception as e:
            yield f"エラーが発生しました: {str(e)}"

    async def _stream_anthropic(self, messages: List[dict]) -> AsyncGenerator[str, None]:
        """Stream from Anthropic"""
        try:
            # Convert messages format for Anthropic
            system_msg = next((m["content"] for m in messages if m["role"] == "system"), "")
            user_messages = [m for m in messages if m["role"] != "system"]

            async with self.anthropic_client.messages.stream(
                model="claude-3-5-sonnet-20241022",
                max_tokens=4096,
                system=system_msg,
                messages=user_messages,
            ) as stream:
                async for text in stream.text_stream:
                    yield text
        except Exception as e:
            yield f"エラーが発生しました: {str(e)}"

