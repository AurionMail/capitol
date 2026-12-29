import "server-only";

import { ServiceError } from "@/lib/server/errors";
import { createDiagnosticContext, logDiagnostic } from "@/lib/server/diagnostics";
import { MAX_DISK_QUOTA_KEY } from "@/lib/server/stalwart/utils";
import type { RoleAssignment, RoleSelection } from "@/lib/server/directory/types";
import { callStalwartMethod, getStalwartConfig, getStalwartSession } from "./client";

function idsToMap(ids: string[]): Record<string, true> {
  return Object.fromEntries(ids.map((id) => [id, true]));
}

function validateDiskQuotaBytes(maxDiskQuota: number | null): number | null {
  if (maxDiskQuota === null) return null;
  if (!Number.isInteger(maxDiskQuota) || maxDiskQuota < 0) {
    throw new ServiceError("maxDiskQuota must be a non-negative integer in bytes or null.", 400);
  }
  return maxDiskQuota;
}

export async function setStalwartUserRole(
  id: string,
  selection: RoleSelection,
  context = createDiagnosticContext("stalwart.role.update"),
): Promise<void> {
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.role_update.started", "info", { roleType: selection.type });

  const { baseUrl, token } = getStalwartConfig();
  const apiUrl = await getStalwartSession(baseUrl, token, context);

  const assignment: RoleAssignment =
    selection.type === "Custom"
      ? { "@type": "Custom", roleIds: idsToMap(selection.roleIds ?? []) }
      : { "@type": selection.type };

  const result = await callStalwartMethod<{
    updated?: Record<string, unknown>;
    notUpdated?: Record<string, unknown>;
  }>(
    apiUrl,
    token,
    "x:Account/set",
    { update: { [id]: { roles: assignment } } },
    context,
  );

  const updated = result.updated ?? {};
  const notUpdated = result.notUpdated ?? {};
  if (Object.hasOwn(notUpdated, id) || !Object.hasOwn(updated, id)) {
    logDiagnostic(context, "stalwart.role_update.failed", "warn", {
      roleType: selection.type,
      durationMs: Date.now() - startedAt,
      result: "rejected",
    });
    throw new ServiceError("Stalwart rejected the update. Check the token permissions.", 403);
  }

  logDiagnostic(context, "stalwart.role_update.completed", "info", {
    roleType: selection.type,
    durationMs: Date.now() - startedAt,
    result: "success",
  });
}

export async function setStalwartUsersDiskQuotaBulk(
  ids: string[],
  maxDiskQuota: number | null,
  context = createDiagnosticContext("stalwart.quota.update"),
): Promise<void> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  const validatedQuota = validateDiskQuotaBytes(maxDiskQuota);
  const startedAt = Date.now();

  const { baseUrl, token } = getStalwartConfig();
  const apiUrl = await getStalwartSession(baseUrl, token, context);

  const patchPath = `quotas/${MAX_DISK_QUOTA_KEY}`;
  const updatePayload = Object.fromEntries(
    uniqueIds.map((id) => [id, { [patchPath]: validatedQuota }]),
  );

  const result = await callStalwartMethod<{
    updated?: Record<string, unknown>;
    notUpdated?: Record<string, unknown>;
  }>(apiUrl, token, "x:Account/set", { update: updatePayload }, context);

  const updated = result.updated ?? {};
  const notUpdated = result.notUpdated ?? {};
  const failedIds = uniqueIds.filter(
    (id) => Object.hasOwn(notUpdated, id) || !Object.hasOwn(updated, id),
  );

  if (failedIds.length > 0) {
    throw new ServiceError(
      `Stalwart rejected quota update for ${failedIds.length} account(s). Check token permissions.`,
      403,
    );
  }

  logDiagnostic(context, "stalwart.quota_update.completed", "info", {
    count: uniqueIds.length,
    durationMs: Date.now() - startedAt,
    result: "success",
  });
}

export async function setStalwartUserDiskQuota(
  id: string,
  maxDiskQuota: number | null,
  context = createDiagnosticContext("stalwart.quota.update"),
): Promise<void> {
  await setStalwartUsersDiskQuotaBulk([id], maxDiskQuota, context);
}