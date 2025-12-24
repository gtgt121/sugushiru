import type { NextRequest } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { conversationId, query, userId, documentIds, difyConversationId } = body

    const apiKey = process.env.DIFY_API_KEY
    let apiUrl = process.env.DIFY_API_URL || "https://api.dify.ai/v1"

    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Dify API key not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    }

    // URLが完全なエンドポイントURLでない場合、/chat-messagesを追加
    if (!apiUrl.includes("/chat-messages")) {
      apiUrl = `${apiUrl}/chat-messages`
    }

    // conversation_idがUUID形式かチェック（UUID形式でない場合は新規会話として扱う）
    const isValidUUID = (str: string) => {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      return uuidRegex.test(str)
    }

    // Dify APIリクエストボディを構築
    const requestBody: any = {
      inputs: {},
      query,
      response_mode: "streaming",
      user: userId || "default-user",
    }

    // Difyのconversation_idを使用（存在する場合）
    // 存在しない場合は、FirebaseのconversationIdがUUID形式の場合のみ使用
    if (difyConversationId && isValidUUID(difyConversationId)) {
      requestBody.conversation_id = difyConversationId
    } else if (conversationId && isValidUUID(conversationId)) {
      requestBody.conversation_id = conversationId
    }

    // filesパラメータは一旦送信しない（ストリーミングチャットのみ実装）
    // Dify APIはfilesにオブジェクト配列を期待するため、文字列ID配列は送信しない
    // 将来的にファイル機能を実装する場合は、適切な形式に変換する必要があります
    // if (documentIds && documentIds.length > 0) {
    //   requestBody.files = documentIds.map(id => ({ type: "file", transfer_method: "remote_url", url: id }))
    // }

    console.log("Dify API request:", {
      url: apiUrl,
      body: { ...requestBody, query: query?.substring(0, 50) + "..." },
    })

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error("Dify API error response:", {
        status: response.status,
        statusText: response.statusText,
        body: errorText,
      })
      throw new Error(`Dify API error: ${response.status} - ${errorText}`)
    }

    // Stream the response back to the client
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        const reader = response.body?.getReader()
        const decoder = new TextDecoder()

        if (reader) {
          try {
            while (true) {
              const { done, value } = await reader.read()
              if (done) break

              const chunk = decoder.decode(value, { stream: true })
              controller.enqueue(encoder.encode(chunk))
            }
          } catch (error) {
            console.error("Stream error:", error)
            controller.error(error)
          } finally {
            try {
              reader.releaseLock()
            } catch (e) {
              // 既に解放されている場合は無視
            }
            controller.close()
          }
        } else {
          controller.close()
        }
      },
    })

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    })
  } catch (error) {
    console.error("Chat API error:", error)
    const errorMessage = error instanceof Error ? error.message : "Failed to send message"
    return new Response(
      JSON.stringify({
        error: "Failed to send message",
        details: errorMessage,
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
