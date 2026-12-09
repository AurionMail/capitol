import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/request-origin";
import { createDiagnosticContext, logDiagnostic } from "@/lib/server/diagnostics";
import { SESSION_COOKIE } from "@/lib/session";

export async function POST(request: NextRequest) {
  const context = createDiagnosticContext("auth.logout");
  logDiagnostic(context, "auth.logout.started");
  if (!isSameOrigin(request)) {
    logDiagnostic(context, "auth.logout.origin_rejected", "warn", {
      result: "rejected",
    });
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const response = NextResponse.redirect(new URL("/oauth2/sessions/logout", process.env.OIDC_ISSUER), 303);
  response.cookies.delete(SESSION_COOKIE);
  logDiagnostic(context, "auth.logout.completed", "info", { result: "success" });
  return response;
}
