import "server-only";

import type { DiagnosticContext } from "@/lib/server/diagnostics";
import { listLdapUsers } from "@/lib/server/ldap";
import type { DirectoryEnricher, DirectoryUser, EnricherContext, StalwartRole } from "./types";
import { createBaseDirectoryUsers, runEnricher } from "./merge-engine";
import { stalwartEnricher, STALWART_ROLES_SHARED_KEY } from "./enrichers/stalwart.enricher";
import { coreApiEnricher } from "./enrichers/core-api.enricher";
import { cryptPadEnricher } from "./enrichers/cryptpad.enricher";

export type DirectoryPipelineResult = {
  users: DirectoryUser[];
  roles: StalwartRole[];
  stats: Record<string, Record<string, unknown>>;
};

export async function buildDirectoryUsers(
  diagnostic: DiagnosticContext,
  enrichers: DirectoryEnricher<any>[] = [
    stalwartEnricher,
    coreApiEnricher,
    cryptPadEnricher,
  ],
): Promise<DirectoryPipelineResult> {
  const ldapUsers = await listLdapUsers(diagnostic);
  let users = createBaseDirectoryUsers(ldapUsers);

  const ctx: EnricherContext = {
    diagnostic,
    shared: new Map(),
  };

  const stats: Record<string, Record<string, unknown>> = {
    ldap: { count: ldapUsers.length },
  };

  for (const enricher of enrichers) {
    const result = await runEnricher(users, enricher, ctx);
    users = result.users;
    if (result.meta) {
      stats[enricher.serviceName] = result.meta;
    }
  }

  users.sort((a, b) => a.displayName.localeCompare(b.displayName));

  const roles = (ctx.shared.get(STALWART_ROLES_SHARED_KEY) as StalwartRole[] | undefined) ?? [];
  return { users, roles, stats };
}