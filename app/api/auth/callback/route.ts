import * as oidc from "openid-client";
import { NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/server/errors";
import {
  configuredUsernameClaim,
  oidcCallbackUrl,
  oidcConfiguration,
} from "@/lib/server/auth";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { hasStalwartAdministratorRole } from "@/lib/server/stalwart/auth";
import {
  clearFlowCookies,
  cookieOptions,
  OIDC_NONCE_COOKIE,
  OIDC_STATE_COOKIE,
  OIDC_VERIFIER_COOKIE,
  SESSION_COOKIE,
  SESSION_DURATION_SECONDS,
  createSessionToken,
} from "@/lib/session";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const context = createDiagnosticContext("auth.callback");
  logDiagnostic(context, "auth.callback.started");
  const state = request.cookies.get(OIDC_STATE_COOKIE)?.value;
  const nonce = request.cookies.get(OIDC_NONCE_COOKIE)?.value;
  const verifier = request.cookies.get(OIDC_VERIFIER_COOKIE)?.value;
  if (!state || !nonce || !verifier) {
    logDiagnostic(context, "auth.callback.transaction_missing", "warn", {
      result: "rejected",
    });
    return new Response("The OIDC transaction has expired. Please sign in again.", { status: 400 });
  }

  try {
    const configuration = await oidcConfiguration(context);
    logDiagnostic(context, "auth.callback.configuration_ready");
    const callbackUrl = new URL(oidcCallbackUrl());
    callbackUrl.search = request.nextUrl.search;
    logDiagnostic(context, "auth.callback.code_exchange.started");
    const tokens = await oidc.authorizationCodeGrant(
      configuration,
      callbackUrl,
      {
        pkceCodeVerifier: verifier,
        expectedState: state,
        expectedNonce: nonce,
      },
    );
    logDiagnostic(context, "auth.callback.code_exchange.completed");
    const claims = tokens.claims();
    const usernameClaim = claims?.[configuredUsernameClaim()];
    if (
      !claims?.sub ||
      typeof usernameClaim !== "string" ||
      !usernameClaim.trim()
    ) {
      logDiagnostic(context, "auth.callback.username_claim_missing", "warn", {
        result: "rejected",
      });
      return new Response("The OIDC provider did not return the expected username claim.", {
        status: 403,
      });
    }

    const username = usernameClaim.trim();
    if (!(await hasStalwartAdministratorRole(username, context))) {
      logDiagnostic(context, "auth.callback.admin_role_denied", "warn", {
        result: "rejected",
      });
      return new Response("This account does not have an administrator role.", {
        status: 403,
      });
    }

    const session = await createSessionToken(claims.sub, username);
    const response = NextResponse.redirect(new URL("/", oidcCallbackUrl()));
    response.cookies.set(
      SESSION_COOKIE,
      session,
      cookieOptions(SESSION_DURATION_SECONDS),
    );
    clearFlowCookies(response);
    logDiagnostic(context, "auth.callback.completed", "info", {
      result: "success",
    });
    return response;
  } catch (error) { console.log(error);
    logDiagnostic(context, "auth.callback.failed", "error", {
      ...safeErrorFields(error),
      result: "failure",
    });
    return errorResponse(error, "OIDC sign-in failed.");
  }
}
