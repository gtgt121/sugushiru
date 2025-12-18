import type { NextRequest } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File

    if (!file) {
      return new Response(JSON.stringify({ error: "No file provided" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    }

    const apiKey = process.env.DIFY_API_KEY
    const baseUrl = process.env.DIFY_API_URL || "https://api.dify.ai/v1"

    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Dify API key not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    }

    const uploadFormData = new FormData()
    uploadFormData.append("file", file)

    const response = await fetch(`${baseUrl}/files/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: uploadFormData,
    })

    if (!response.ok) {
      throw new Error(`Dify file upload error: ${response.status}`)
    }

    const data = await response.json()
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  } catch (error) {
    console.error("Upload API error:", error)
    return new Response(JSON.stringify({ error: "Failed to upload file" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    })
  }
}
