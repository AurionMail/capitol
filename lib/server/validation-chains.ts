import "server-only";

export type ValidationChain = {
  id: string;
  validation_chain: string;
  comment: string;
  usage_count: number;
  enabled: boolean;
  max_usage: number | null;
  created_at: string;
  updated_at: string;
};

export type CreateValidationChainInput = {
  validation_chain: string;
  comment?: string;
  enabled?: boolean;
  max_usage?: number | null;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

function getBaseUrl(): string {
  const raw =
    process.env.INTERNAL_API_URL ??
    "http://localhost:8080";
  return raw.replace(/\/+$/, "");
}

function getInternalSecret(): string {
  const secret = process.env.INTERNAL_SECRET;
  if (!secret) {
    throw new Error("Missing INTERNAL_SECRET environment variable.");
  }
  return secret;
}

async function internalRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ status: number; data: T | null; error?: string }> {
  const url = `${getBaseUrl()}/api/internal/validation-chains${path}`;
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

export async function listValidationChains() {
  return internalRequest<{ items: ValidationChain[] }>("");
}

export async function createValidationChain(payload: CreateValidationChainInput) {
  return internalRequest<ValidationChain>("", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function disableValidationChain(id: string) {
  return internalRequest<ValidationChain>(`/${encodeURIComponent(id)}/disable`, {
    method: "PATCH",
  });
}

export async function enableValidationChain(id: string) {
  return internalRequest<ValidationChain>(`/${encodeURIComponent(id)}/enable`, {
    method: "PATCH",
  });
}

export async function deleteValidationChain(id: string) {
  return internalRequest<null>(`/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}