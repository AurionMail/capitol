import "server-only";

import { Client, type Entry } from "ldapts";
import { ServiceError } from "@/lib/server/errors";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new ServiceError(`Required configuration ${name} is missing.`, 503);
  }
  return value;
}

export type NewLdapUser = {
  username: string;
  firstName: string;
  lastName: string;
  email?: string;
  password: string;
};

export type LdapUser = {
  username: string;
  firstName: string | null;
  lastName: string | null;
  displayName: string;
  email: string | null;
  createdAt: string | null;
};


function parseLdapDate(value: string | null): string | null {
  if (!value) return null;
  const match =
    /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:[.,]\d+)?(Z|[+-]\d{4})?$/.exec(value);
  if (match) {
    const [, y, mo, d, h, mi, s, tz] = match;
    const zone = !tz || tz === "Z" ? "Z" : `${tz.slice(0, 3)}:${tz.slice(3)}`;
    const date = new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}${zone}`);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function firstValue(entry: Entry, attribute: string) {
  const raw = entry[attribute];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value === "string") return value.trim() || null;
  if (Buffer.isBuffer(value)) return value.toString("utf8").trim() || null;
  return null;
}

export async function listLdapUsers(
  context = createDiagnosticContext("ldap.list"),
): Promise<LdapUser[]> {
  const startedAt = Date.now();
  logDiagnostic(context, "ldap.list.started");
  const url = requiredEnv("LDAP_URL");

  const usersDn = requiredEnv("LDAP_USERS_DN");
  const client = new Client({
    url,
    timeout: 10_000,
    connectTimeout: 5_000,
  });

  try {
    await client.bind(
      requiredEnv("LDAP_BIND_DN"),
      requiredEnv("LDAP_BIND_PASSWORD"),
    );
    logDiagnostic(context, "ldap.bind.succeeded", "info", {
      step: "list",
      durationMs: Date.now() - startedAt,
    });

    const users: LdapUser[] = [];
    let pageNumber = 0;
    for await (const page of client.searchPaginated(usersDn, {
      scope: "sub",
      filter: "(&(objectClass=inetOrgPerson)(uid=*))",
      attributes: ["uid", "givenName", "sn", "cn", "mail", "createTimestamp", "creation_date"],
      paged: { pageSize: 250 },
    })) {
      pageNumber += 1;
      logDiagnostic(context, "ldap.search.page", "info", {
        page: pageNumber,
        count: page.searchEntries.length,
      });
      for (const entry of page.searchEntries) {
        const username = firstValue(entry, "uid");
        if (!username) continue;

        const firstName = firstValue(entry, "givenName");
        const lastName = firstValue(entry, "sn");
        users.push({
          username,
          firstName,
          lastName,
          displayName: firstValue(entry, "cn") ||
            [firstName, lastName].filter(Boolean).join(" ") ||
            username,
          email: firstValue(entry, "mail"),
          createdAt: parseLdapDate(
            firstValue(entry, "createTimestamp") ?? firstValue(entry, "creation_date"),
          ),

        });
      }
    }

    const sortedUsers = users.sort((left, right) =>
      left.displayName.localeCompare(right.displayName),
    );
    logDiagnostic(context, "ldap.list.completed", "info", {
      count: sortedUsers.length,
      durationMs: Date.now() - startedAt,
      result: "success",
    });
    return sortedUsers;
  } catch (error) { console.log(error);
    logDiagnostic(context, "ldap.list.failed", "error", {
      ...safeErrorFields(error),
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    throw new ServiceError(
      "Unable to retrieve LDAP users. Check the connection, base DN, and service account permissions.",
      502,
    );
  } finally {
    await client.unbind();
  }
}

export async function createLdapUser(
  user: NewLdapUser,
  context = createDiagnosticContext("ldap.create"),
) {
  const startedAt = Date.now();
  logDiagnostic(context, "ldap.create.started");
  const url = requiredEnv("LDAP_URL");

  const client = new Client({
    url,
    timeout: 10_000,
    connectTimeout: 5_000,
  });

  try {
    await client.bind(
      requiredEnv("LDAP_BIND_DN"),
      requiredEnv("LDAP_BIND_PASSWORD"),
    );
    logDiagnostic(context, "ldap.bind.succeeded", "info", {
      step: "create",
      durationMs: Date.now() - startedAt,
    });

    const userDn = `uid=${user.username},${requiredEnv("LDAP_USERS_DN")}`;
    await client.add(userDn, {
      objectClass: ["top", "person", "organizationalPerson", "inetOrgPerson"],
      uid: user.username,
      cn: `${user.firstName} ${user.lastName}`.trim(),
      sn: user.lastName,
      givenName: user.firstName,
      userPassword: user.password,
      ...(user.email ? { mail: user.email } : {}),
    });
    logDiagnostic(context, "ldap.create.completed", "info", {
      durationMs: Date.now() - startedAt,
      result: "success",
    });
  } catch (error) { console.log(error);
    logDiagnostic(context, "ldap.create.failed", "error", {
      ...safeErrorFields(error),
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    throw new ServiceError(
      "Unable to create the LDAP user. Check the target DN and service account permissions.",
      502,
    );
  } finally {
    await client.unbind();
  }
}
