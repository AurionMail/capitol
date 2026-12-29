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
  isAdministratorRole,
  type StalwartQuotas,
  type StalwartRoleDefinition,
} from "@/lib/server/stalwart/utils";
import type { RoleAssignment, StalwartRole, StalwartUserData } from "@/lib/server/directory/types";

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

type MethodResponse<T> = {
  methodResponses: [string, T, string][];
};

export type StalwartDirectorySnapshot = {
  users: StalwartUserData[];
  roles: StalwartRole[];
  administratorRoleIds: Set<string>;
};

export function getStalwartConfig(): { baseUrl: URL; token: string } {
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
  } catch (error) {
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
  } catch (error) {
    logDiagnostic(context, "stalwart.http.invalid_json", "error", {
      ...safeErrorFields(error),
      step,
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    throw new ServiceError("Stalwart returned invalid JSON.", 502);
  }
}

export async function getStalwartSession(
  baseUrl: URL,
  token: string,
  context: DiagnosticContext,
): Promise<URL> {
  const sessionUrl = new URL("/.well-known/jmap", baseUrl);
  const session = await fetchJson<JmapSession>(sessionUrl, token, context, "jmap_session");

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

export async function callStalwartMethod<T>(
  apiUrl: URL,
  token: string,
  method: string,
  args: Record<string, unknown>,
  context: DiagnosticContext,
): Promise<T> {
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.jmap.started", "info", { method });

  const result = await fetchJson<MethodResponse<T>>(apiUrl, token, context, "jmap_method", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      using: [CORE_CAPABILITY, STALWART_CAPABILITY],
      methodCalls: [[method, args, "call"]],
    }),
  });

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

function normalizeRoleAssignment(value?: RoleAssignment): RoleAssignment {
  if (value?.["@type"] === "Admin" || value?.["@type"] === "Custom") {
    return value;
  }
  return { "@type": "User" };
}

async function queryAllIds(
  apiUrl: URL,
  token: string,
  method: string,
  context: DiagnosticContext,
): Promise<string[]> {
  const ids: string[] = [];
  for (let position = 0; ; ) {
    const result = await callStalwartMethod<{ ids?: string[]; total?: number }>(
      apiUrl,
      token,
      method,
      { position, limit: PAGE_SIZE, calculateTotal: true },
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

export async function loadStalwartDirectory(
  context: DiagnosticContext = createDiagnosticContext("stalwart.list"),
): Promise<StalwartDirectorySnapshot> {
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.list.started");

  const { baseUrl, token } = getStalwartConfig();
  const apiUrl = await getStalwartSession(baseUrl, token, context);

  const [accountIds, roleIds] = await Promise.all([
    queryAllIds(apiUrl, token, "x:Account/query", context),
    queryAllIds(apiUrl, token, "x:Role/query", context),
  ]);

  const [accountsResult, rolesResult] = await Promise.all([
    callStalwartMethod<{ list?: StalwartAccount[] }>(
      apiUrl,
      token,
      "x:Account/get",
      {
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
      },
      context,
    ),
    callStalwartMethod<{ list?: StalwartRoleDefinition[] }>(
      apiUrl,
      token,
      "x:Role/get",
      { ids: roleIds, properties: ["id", "description"] },
      context,
    ),
  ]);

  const rawRoles = rolesResult.list ?? [];
  const roles: StalwartRole[] = rawRoles
    .map((role) => ({ id: role.id, name: role.description || role.id }))
    .sort((left, right) => left.name.localeCompare(right.name));

  const roleNamesById = new Map(roles.map((role) => [role.id, role.name]));

  const users: StalwartUserData[] = (accountsResult.list ?? []).map((account) => {
    const assignment = normalizeRoleAssignment(account.roles);
    const assignedRoleIds =
      assignment["@type"] === "Custom" ? Object.keys(assignment.roleIds ?? {}) : [];
    const roleNames = assignedRoleIds.map((id) => roleNamesById.get(id) ?? id);
    const roleLabel =
      assignment["@type"] === "Custom"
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
    administratorRoleIds: new Set(rawRoles.filter(isAdministratorRole).map((role) => role.id)),
  };
}