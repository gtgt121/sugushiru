import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const user = request.cookies.get("user");

  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  try {
    const userData = JSON.parse(user.value);
    return NextResponse.json({ user: userData });
  } catch (error) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
}





