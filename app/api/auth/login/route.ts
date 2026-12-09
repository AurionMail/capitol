import * as oidc from "openid-client";
import { NextResponse } from "next/server";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { errorResponse } from "@/lib/server/errors";
import { oidcCallbackUrl, oidcConfiguration } from "@/lib/server/auth";
import {
  cookieOptions,
  OIDC_NONCE_COOKIE,
  OIDC_STATE_COOKIE,
  OIDC_VERIFIER_COOKIE,
} from "@/lib/session";

export const runtime = "nodejs";

export async function GET() {
  const context = createDiagnosticContext("auth.login");
  logDiagnostic(context, "auth.login.started");
  try {
    const configuration = await oidcConfiguration(context);
    logDiagnostic(context, "auth.login.configuration_ready");
    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const verifier = oidc.randomPKCECodeVerifier();
    const challenge = await oidc.calculatePKCECodeChallenge(verifier);
    const authorizationUrl = oidc.buildAuthorizationUrl(configuration, {
      redirect_uri: oidcCallbackUrl(),
      response_type: "code",
      scope: "openid profile email",
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: "S256",
    });

    const response = NextResponse.redirect(authorizationUrl);
    const options = cookieOptions(10 * 60);
    response.cookies.set(OIDC_STATE_COOKIE, state, options);
    response.cookies.set(OIDC_NONCE_COOKIE, nonce, options);
    response.cookies.set(OIDC_VERIFIER_COOKIE, verifier, options);
    logDiagnostic(context, "auth.login.redirect_created", "info", {
      result: "success",
    });
    return response;
  } catch (error) { console.log(error);
    logDiagnostic(context, "auth.login.failed", "error", {
      ...safeErrorFields(error),
      result: "failure",
    });
    return errorResponse(error, "Unable to start OIDC sign-in.");
  }
}
