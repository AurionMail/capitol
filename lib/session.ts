import { jwtVerify } from "jose/jwt/verify";
import { SignJWT } from "jose/jwt/sign";

export const SESSION_COOKIE = "aurion-session";
export const OIDC_STATE_COOKIE = "aurion-oidc-state";
export const OIDC_NONCE_COOKIE = "aurion-oidc-nonce";
export const OIDC_VERIFIER_COOKIE = "aurion-oidc-verifier";
export const SESSION_DURATION_SECONDS = 8 * 60 * 60;

function sessionKey() {
  const secret = process.env.APP_SESSION_SECRET;
  if (!secret) {
    throw new Error("APP_SESSION_SECRET is not configured.");
  }
  if (secret.length < 32) {
    throw new Error("APP_SESSION_SECRET must contain at least 32 characters.");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(subject: string, username: string) {
  return new SignJWT({ username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(sessionKey());
}

export async function verifySessionToken(token: string) {
  const { payload } = await jwtVerify(token, sessionKey(), {
    algorithms: ["HS256"],
  });
  if (
    typeof payload.sub !== "string" ||
    typeof payload.username !== "string" ||
    !payload.username
  ) {
    throw new Error("Session claims are invalid.");
  }
  return { subject: payload.sub, username: payload.username };
}

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function clearFlowCookies(response: Response) {
  for (const name of [OIDC_STATE_COOKIE, OIDC_NONCE_COOKIE, OIDC_VERIFIER_COOKIE]) {
    response.headers.append(
      "Set-Cookie",
      `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
    );
  }
}
