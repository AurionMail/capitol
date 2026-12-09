import { NextRequest } from "next/server";

export function isSameOrigin(request: NextRequest) {
  const originHeader = request.headers.get("origin");
  const host = request.headers.get("host");
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const expectedProtocol = forwardedProtocol
    ? `${forwardedProtocol}:`
    : request.nextUrl.protocol;

  if (!originHeader || !host) return false;
  try {
    const origin = new URL(originHeader);
    return origin.host === host && origin.protocol === expectedProtocol;
  } catch {
    return false;
  }
}
