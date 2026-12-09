import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

export async function GET() {
  const response = new NextResponse(
    "This account does not have an administrator role.",
    {
      status: 403,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/plain; charset=utf-8",
      },
    },
  );
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
