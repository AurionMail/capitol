import "server-only";

import type {
  DirectoryEnricher,
  DirectoryUser,
  EnricherContext,
  LdapSourceUser,
  MergePivotKind,
} from "./types";
import { normalizeKey } from "./normalize";

function getLdapPivot(user: DirectoryUser, kind: MergePivotKind): string | null {
  switch (kind) {
    case "username":
      return normalizeKey(user.username);
    case "email":
      return normalizeKey(user.email);
    case "name":
      return normalizeKey(user.displayName);
    case "custom":
      return null;
  }
}

function buildIndex<T>(
  items: T[],
  extractor: (item: T, kind: MergePivotKind) => string | null | undefined,
  kind: MergePivotKind,
): Map<string, T[]> {
  const index = new Map<string, T[]>();
  for (const item of items) {
    const key = normalizeKey(extractor(item, kind));
    if (!key) continue;
    const bucket = index.get(key) ?? [];
    bucket.push(item);
    index.set(key, bucket);
  }
  return index;
}

export function createBaseDirectoryUsers(ldapUsers: LdapSourceUser[]): DirectoryUser[] {
  return ldapUsers.map((ldapUser) => ({
    key: `ldap:${normalizeKey(ldapUser.username) ?? ldapUser.username}`,
    username: ldapUser.username,
    displayName: ldapUser.displayName,
    email: ldapUser.email,
    state: "active",
    createdAt: ldapUser.createdAt,
    sources: {
      ldap: true,
      stalwart: null,
      coreApi: null,
      cryptpad: null,
    },
  }));
}

export async function runEnricher<TItem>(
  users: DirectoryUser[],
  enricher: DirectoryEnricher<TItem>,
  ctx: EnricherContext,
): Promise<{ users: DirectoryUser[]; meta?: Record<string, unknown> }> {
  const { items, extractPivot, meta } = await enricher.load(ctx);
  const { pivots, includeOrphans = false } = enricher.policy;

  // Pré-indexe LDAP par pivot pour détecter les collisions (strictUnique)
  const ldapIndexes = new Map<MergePivotKind, Map<string, DirectoryUser[]>>();
  const serviceIndexes = new Map<MergePivotKind, Map<string, TItem[]>>();

  for (const { kind } of pivots) {
    ldapIndexes.set(kind, buildIndex(users, getLdapPivot, kind));
    serviceIndexes.set(kind, buildIndex(items, extractPivot, kind));
  }

  const matchedServiceItems = new Set<TItem>();

  const enrichedUsers = users.map((user) => {
    let matched: TItem | null = null;

    for (const { kind, strictUnique = true } of pivots) {
      const pivotValue = getLdapPivot(user, kind);
      if (!pivotValue) continue;

      const ldapBucket = ldapIndexes.get(kind)?.get(pivotValue) ?? [];
      const serviceBucket = serviceIndexes.get(kind)?.get(pivotValue) ?? [];

      if (strictUnique && (ldapBucket.length !== 1 || serviceBucket.length !== 1)) {
        continue;
      }

      const candidate = serviceBucket[0];
      if (candidate && !matchedServiceItems.has(candidate)) {
        matched = candidate;
        matchedServiceItems.add(candidate);
        break;
      }
    }

    return enricher.apply(user, matched, ctx);
  });

  if (!includeOrphans) {
    return { users: enrichedUsers, meta };
  }

  // Optionnel : si un service exige de garder des orphelins hors LDAP
  const orphans = items
    .filter((item) => !matchedServiceItems.has(item))
    .map((item) => {
      const stub: DirectoryUser = {
        key: `${enricher.serviceName}:${normalizeKey(extractPivot(item, "username")) ?? crypto.randomUUID()}`,
        username: extractPivot(item, "username") ?? "",
        displayName: extractPivot(item, "name") ?? extractPivot(item, "username") ?? "",
        email: extractPivot(item, "email") ?? null,
        state: "orphan",
        createdAt: null,
        sources: {
          ldap: false,
          stalwart: null,
          coreApi: null,
          cryptpad: null,
        },
      };
      return enricher.apply(stub, item, ctx);
    });

  return { users: [...enrichedUsers, ...orphans], meta };
}