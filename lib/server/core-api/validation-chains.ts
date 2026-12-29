import "server-only";
import { internalRequest } from "./common";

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