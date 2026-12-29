import type {
  DirectoryUser,
  DiskQuotaUpdatePayload,
  RoleSelection,
  StalwartRole,
  ValidationChain,
} from "@/app/types/directory";

export async function fetchDirectoryUsers(): Promise<{ users: DirectoryUser[]; roles: StalwartRole[] }> {
  const response = await fetch("/api/users", { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to load users.");
  return data as { users: DirectoryUser[]; roles: StalwartRole[] };
}

export async function fetchValidationChains(): Promise<ValidationChain[]> {
  const response = await fetch("/api/validation-chains", { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to load validation chains.");
  return (data.items ?? []) as ValidationChain[];
}

export async function patchStalwartUserRole(userId: string, selection: RoleSelection): Promise<void> {
  const response = await fetch(`/api/stalwart/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(selection),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to update the Stalwart role.");
}

export async function patchStalwartUsersDiskQuota(
  ids: string[],
  maxDiskQuota: number | null,
): Promise<void> {
  const payload: DiskQuotaUpdatePayload = { ids, maxDiskQuota };
  const response = await fetch("/api/stalwart/users/disk-quota", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to update Stalwart disk quota.");
}

export async function createValidationChain(payload: {
  validation_chain: string;
  comment: string;
  enabled: boolean;
  max_usage?: number;
}): Promise<ValidationChain> {
  const response = await fetch("/api/validation-chains", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ?? "Unable to create the validation chain.");
  }
  return data as ValidationChain;
}

export async function setValidationChainEnabled(chainId: string, enabled: boolean): Promise<void> {
  const action = enabled ? "enable" : "disable";
  const response = await fetch(`/api/validation-chains/${encodeURIComponent(chainId)}/${action}`, {
    method: "PATCH",
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ?? `Unable to ${action} the validation chain.`);
  }
}

export async function deleteValidationChain(chainId: string): Promise<void> {
  const response = await fetch(`/api/validation-chains/${encodeURIComponent(chainId)}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    let errMsg = "Unable to delete the validation chain.";
    try {
      const data = await response.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // 204 has no body; non-204 non-JSON falls back to default message
    }
    throw new Error(errMsg);
  }
}

export async function fetchReservedNames(): Promise<string[]> {
  const response = await fetch("/api/reserved-names", { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to load reserved names.");
  return (data.items ?? []) as string[];
}

export async function addReservedName(username: string): Promise<string[]> {
  const response = await fetch("/api/reserved-names", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to add reserved username.");
  return (data.items ?? []) as string[];
}

export async function deleteReservedName(username: string): Promise<string[]> {
  const response = await fetch(
    `/api/reserved-names?username=${encodeURIComponent(username)}`,
    { method: "DELETE" },
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Unable to remove reserved username.");
  return (data.items ?? []) as string[];
}