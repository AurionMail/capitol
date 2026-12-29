export function getBaseUrl(): string {
  const raw =
    process.env.INTERNAL_API_URL ??
    "http://localhost:8080";
  return raw.replace(/\/+$/, "");
}

export function getInternalSecret(): string {
  const secret = process.env.INTERNAL_SECRET;
  if (!secret) {
    throw new Error("Missing INTERNAL_SECRET environment variable.");
  }
  return secret;
}

export async function internalRequest<T>(
  path: string,
  init: RequestInit = {},
  basePath = "/api/internal/validation-chains",
): Promise<{ status: number; data: T | null; error?: string }> {
  const url = `${getBaseUrl()}${basePath}${path}`;
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${getInternalSecret()}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });

  if (response.status === 204) {
    return { status: 204, data: null };
  }

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const message =
      typeof parsed === "object" &&
      parsed !== null &&
      "error" in parsed &&
      typeof (parsed as { error?: unknown }).error === "string"
        ? (parsed as { error: string }).error
        : `Upstream request failed with status ${response.status}`;
    return { status: response.status, data: null, error: message };
  }

  return { status: response.status, data: parsed as T };
}