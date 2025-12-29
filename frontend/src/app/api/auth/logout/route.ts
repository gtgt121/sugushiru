import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ success: true });
  
  // クッキーを削除
  response.cookies.delete("user");
  response.cookies.delete("access_token");
  response.cookies.delete("refresh_token");
  
  return response;
}





