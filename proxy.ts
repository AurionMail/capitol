import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/request-origin";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export async function proxy(request: NextRequest) {
  const sessionSecret = process.env.APP_SESSION_SECRET;
  if (!sessionSecret || sessionSecret.length < 32) {
    return NextResponse.json(
      { error: "Console OIDC authentication is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.redirect(new URL("/api/auth/login", request.url));
  }

  try {
    await verifySessionToken(token);
  } catch {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      const response = NextResponse.json(
        { error: "Session is invalid or has expired." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
      response.cookies.delete(SESSION_COOKIE);
      return response;
    }
    const response = NextResponse.redirect(new URL("/api/auth/login", request.url));
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  if (
    request.nextUrl.pathname.startsWith("/api/") &&
    !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
    !isSameOrigin(request)
  ) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api/auth/|_next/static|_next/image|favicon.ico).*)",
  ],
};
