import "server-only";

import { ServiceError } from "@/lib/server/errors";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
  type DiagnosticContext,
} from "@/lib/server/diagnostics";
import {
  extractMaxDiskQuota,
  hasAdministratorRoleAssignment,
  isAdministratorRole,
  MAX_DISK_QUOTA_KEY,
  type StalwartQuotas,
  type StalwartRoleDefinition,
} from "@/lib/server/stalwart-role-access";

const CORE_CAPABILITY = "urn:ietf:params:jmap:core";
const STALWART_CAPABILITY = "urn:stalwart:jmap";
const PAGE_SIZE = 100;

type JmapSession = {
  apiUrl: string;
  capabilities?: Record<string, unknown>;
};

type StalwartAccount = {
  id: string;
  "@type"?: string;
  name: string;
  description?: string | null;
  emailAddress?: string | null;
  roles?: RoleAssignment;
  quotas?: StalwartQuotas | null;
  usedDiskQuota?: number | null;
};

type RoleAssignment = {
  "@type": "User" | "Admin" | "Custom";
  roleIds?: Record<string, boolean>;
};

type StalwartRole = StalwartRoleDefinition;

type MethodResponse<T> = {
  methodResponses: [string, T, string][];
};

function configuration() {
  const serverUrl = process.env.STALWART_JMAP_URL;
  const token = process.env.STALWART_JMAP_TOKEN;
  if (!serverUrl || !token) {
    throw new ServiceError("Stalwart JMAP configuration is missing.", 503);
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(serverUrl);
  } catch {
    throw new ServiceError("STALWART_JMAP_URL is not a valid URL.", 503);
  }

  if (!["https:", "http:"].includes(baseUrl.protocol)) {
    throw new ServiceError("STALWART_JMAP_URL must use HTTP or HTTPS.", 503);
  }

  return { baseUrl, token };
}

async function fetchJson<T>(
  url: URL,
  token: string,
  context: DiagnosticContext,
  step: string,
  init?: RequestInit,
): Promise<T> {
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.http.started", "info", { step });
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) { console.log(error);
    logDiagnostic(context, "stalwart.http.failed", "error", {
      ...safeErrorFields(error),
      step,
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    throw new ServiceError("The Stalwart server is unreachable.", 502);
  }

  if (!response.ok) {
    logDiagnostic(context, "stalwart.http.failed", "error", {
      step,
      durationMs: Date.now() - startedAt,
      httpStatus: response.status,
      result: "failure",
    });
    throw new ServiceError(`Stalwart responded with HTTP status ${response.status}.`, 502);
  }

  try {
    const result = (await response.json()) as T;
    logDiagnostic(context, "stalwart.http.completed", "info", {
      step,
      durationMs: Date.now() - startedAt,
      httpStatus: response.status,
      result: "success",
    });
    return result;
  } catch (error) { console.log(error);
    logDiagnostic(context, "stalwart.http.invalid_json", "error", {
      ...safeErrorFields(error),
      step,
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    throw new ServiceError("Stalwart returned invalid JSON.", 502);
  }
}

async function getSession(
  baseUrl: URL,
  token: string,
  context: DiagnosticContext,
) {
  const sessionUrl = new URL("/.well-known/jmap", baseUrl);
  const session = await fetchJson<JmapSession>(
    sessionUrl,
    token,
    context,
    "jmap_session",
  );

  let apiUrl: URL;
  try {
    apiUrl = new URL(session.apiUrl, baseUrl);
  } catch {
    throw new ServiceError("Stalwart announced an invalid JMAP URL.", 502);
  }

  if (apiUrl.origin !== baseUrl.origin) {
    throw new ServiceError("Stalwart's JMAP URL does not match the configured server.", 502);
  }

  logDiagnostic(context, "stalwart.session.ready");
  return apiUrl;
}

async function call<T>(
  apiUrl: URL,
  token: string,
  method: string,
  args: Record<string, unknown>,
  context: DiagnosticContext,
): Promise<T> {
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.jmap.started", "info", { method });
  const result = await fetchJson<MethodResponse<T>>(
    apiUrl,
    token,
    context,
    "jmap_method",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        using: [CORE_CAPABILITY, STALWART_CAPABILITY],
        methodCalls: [[method, args, "call"]],
      }),
    },
  );

  const methodResponse = result.methodResponses?.find((item) => item[2] === "call");
  if (!methodResponse || methodResponse[0] === "error") {
    logDiagnostic(context, "stalwart.jmap.failed", "error", {
      method,
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    throw new ServiceError("The JMAP request failed. Check the Stalwart token permissions.", 502);
  }
  logDiagnostic(context, "stalwart.jmap.completed", "info", {
    method,
    durationMs: Date.now() - startedAt,
    result: "success",
  });
  return methodResponse[1] as T;
}

export type StalwartRoleOption = {
  id: string;
  name: string;
};

export type StalwartUser = {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  assignment: RoleAssignment;
  roleNames: string[];
  roleLabel: string;
  quotas: StalwartQuotas;
  maxDiskQuota: number | null;
  usedDiskQuota: number | null;
};

export type RoleSelection = {
  type: "User" | "Admin" | "Custom";
  roleIds?: string[];
};

function roleAssignment(value?: RoleAssignment): RoleAssignment {
  if (value?.["@type"] === "Admin" || value?.["@type"] === "Custom") {
    return value;
  }
  return { "@type": "User" };
}

function idsToMap(ids: string[]) {
  return Object.fromEntries(ids.map((id) => [id, true]));
}

async function queryAllIds(
  apiUrl: URL,
  token: string,
  method: string,
  context: DiagnosticContext,
  filter?: object,
) {
  const ids: string[] = [];
  for (let position = 0; ; ) {
    const result = await call<{ ids?: string[]; total?: number }>(
      apiUrl,
      token,
      method,
      {
        ...(filter ? { filter } : {}),
        position,
        limit: PAGE_SIZE,
        calculateTotal: true,
      },
      context,
    );

    const page = result.ids ?? [];
    logDiagnostic(context, "stalwart.query.page", "info", {
      method,
      page: Math.floor(position / PAGE_SIZE) + 1,
      count: page.length,
    });
    if (page.length === 0) break;
    ids.push(...page);
    position += page.length;
    if (typeof result.total === "number" && position >= result.total) break;
    if (page.length < PAGE_SIZE) break;
  }
  return ids;
}

async function loadStalwartDirectory(context: DiagnosticContext) {
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.list.started");
  const { baseUrl, token } = configuration();
  const apiUrl = await getSession(baseUrl, token, context);
  const [accountIds, roleIds] = await Promise.all([
    queryAllIds(apiUrl, token, "x:Account/query", context),
    queryAllIds(apiUrl, token, "x:Role/query", context),
  ]);
  const [accountsResult, rolesResult] = await Promise.all([
    call<{ list?: StalwartAccount[] }>(apiUrl, token, "x:Account/get", {
      ids: accountIds,
      properties: [
        "id",
        "name",
        "description",
        "emailAddress",
        "roles",
        "quotas",
        "usedDiskQuota",
      ],
    }, context),
    call<{ list?: StalwartRole[] }>(apiUrl, token, "x:Role/get", {
      ids: roleIds,
      properties: ["id", "description"],
    }, context),
  ]);
  const rawRoles = rolesResult.list ?? [];
  const roles = rawRoles
    .map((role) => ({
      id: role.id,
      name: role.description || role.id,
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
  const roleNamesById = new Map(roles.map((role) => [role.id, role.name]));

  const users = (accountsResult.list ?? [])
    .map((account) => {
      const assignment = roleAssignment(account.roles);
      const assignedRoleIds = assignment["@type"] === "Custom"
        ? Object.keys(assignment.roleIds ?? {})
        : [];
      const roleNames = assignedRoleIds.map((id) => roleNamesById.get(id) ?? id);
      const roleLabel = assignment["@type"] === "Custom"
        ? roleNames.join(", ") || "Custom roles"
        : assignment["@type"] === "Admin"
          ? "Admin (default role)"
          : "User (default role)";
      const quotas = account.quotas ?? {};
      const maxDiskQuota = extractMaxDiskQuota(quotas);
      const usedDiskQuota =
        typeof account.usedDiskQuota === "number" && Number.isFinite(account.usedDiskQuota)
          ? account.usedDiskQuota
          : null;

      return {
        id: account.id,
        username: account.name,
        displayName: account.description || account.name,
        email: account.emailAddress || null,
        assignment,
        roleNames,
        roleLabel,
        quotas,
        maxDiskQuota,
        usedDiskQuota,
      };
    });

  logDiagnostic(context, "stalwart.list.completed", "info", {
    count: users.length,
    durationMs: Date.now() - startedAt,
    result: "success",
  });
  return {
    users,
    roles,
    administratorRoleIds: new Set(
      rawRoles.filter(isAdministratorRole).map((role) => role.id),
    ),
  };
}

export async function listStalwartUsers(
  context = createDiagnosticContext("stalwart.list"),
): Promise<{
  users: StalwartUser[];
  roles: StalwartRoleOption[];
}> {
  const directory = await loadStalwartDirectory(context);
  return { users: directory.users, roles: directory.roles };
}

export async function hasStalwartAdministratorRole(
  username: string,
  context = createDiagnosticContext("stalwart.authorization"),
) {
  const directory = await loadStalwartDirectory(context);
  const normalizedUsername = username
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("en-US");
  const user = directory.users.find(
    (account) =>
      account.username.normalize("NFKC").trim().toLocaleLowerCase("en-US") ===
      normalizedUsername,
  );
  if (!user) return false;
  return hasAdministratorRoleAssignment(
    user.assignment,
    directory.administratorRoleIds,
  );
}

export async function setStalwartUserRole(
  id: string,
  selection: RoleSelection,
  context = createDiagnosticContext("stalwart.role.update"),
) {
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.role_update.started", "info", {
    roleType: selection.type,
  });
  const { baseUrl, token } = configuration();
  const apiUrl = await getSession(baseUrl, token, context);
  const assignment: RoleAssignment = selection.type === "Custom"
    ? { "@type": "Custom", roleIds: idsToMap(selection.roleIds ?? []) }
    : { "@type": selection.type };

  const result = await call<{
    updated?: Record<string, unknown>;
    notUpdated?: Record<string, unknown>;
  }>(
    apiUrl,
    token,
    "x:Account/set",
    {
      update: {
        [id]: { roles: assignment },
      },
    },
    context,
  );
  const notUpdated = result.notUpdated ?? {};
  const updated = result.updated ?? {};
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

function validateDiskQuotaBytes(maxDiskQuota: number | null) {
  if (maxDiskQuota === null) return null;
  if (!Number.isInteger(maxDiskQuota) || maxDiskQuota < 0) {
    throw new ServiceError("maxDiskQuota must be a non-negative integer in bytes or null.", 400);
  }
  return maxDiskQuota;
}

export async function setStalwartUsersDiskQuotaBulk(
  ids: string[],
  maxDiskQuota: number | null,
  context = createDiagnosticContext("stalwart.quota.update"),
) {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  const validatedQuota = validateDiskQuotaBytes(maxDiskQuota);
  const startedAt = Date.now();


  const { baseUrl, token } = configuration();
  const apiUrl = await getSession(baseUrl, token, context);

  const patchPath = `quotas/${MAX_DISK_QUOTA_KEY}`;
  const updatePayload = Object.fromEntries(
    uniqueIds.map((id) => [id, { [patchPath]: validatedQuota }]),
  );

  const result = await call<{
    updated?: Record<string, unknown>;
    notUpdated?: Record<string, unknown>;
  }>(
    apiUrl,
    token,
    "x:Account/set",
    {
      update: updatePayload,
    },
    context,
  );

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
) {
  await setStalwartUsersDiskQuotaBulk([id], maxDiskQuota, context);
}