import "server-only";

import type { LdapUser } from "@/lib/server/ldap";
import type { StalwartUser } from "@/lib/server/stalwart";
import {
  CryptPadQuotaInfo,
  mergeCryptPadUsers,
  type InternalDirectoryUser,
} from "@/lib/server/cryptpad-utils";

export type DirectoryUser = {
  key: string;
  username: string;
  displayName: string;
  state: string;
  email: string | null;
  inLdap: boolean;
  stalwart: StalwartUser | null;
  cryptpad: { copyValue: string } | null;
  createdAt: string | null;

};

type MatchField = "username" | "email" | "name";

function normalize(value: string | null | undefined) {
  return value?.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US") || null;
}

function indexBy<T>(users: T[], getValue: (user: T, field: MatchField) => string | null) {
  const index = new Map<MatchField, Map<string, T[]>>([
    ["username", new Map()],
    ["email", new Map()],
    ["name", new Map()],
  ]);

  for (const user of users) {
    for (const field of ["username", "email", "name"] as const) {
      const value = normalize(getValue(user, field));
      if (!value) continue;
      const entries = index.get(field)?.get(value) ?? [];
      entries.push(user);
      index.get(field)?.set(value, entries);
    }
  }
  return index;
}

export function mergeDirectoryUsers(
  ldapUsers: LdapUser[],
  stalwartUsers: StalwartUser[],
  cryptPadUsers: InternalDirectoryUser[],
  cryptPadDomain: string,
  cryptpadActiveCustomQuotas: Map<string, CryptPadQuotaInfo>
): DirectoryUser[] {
  const ldapIndex = indexBy(ldapUsers, (user, field) => {
    if (field === "username") return user.username;
    if (field === "email") return user.email;
    return user.displayName;
  });
  const stalwartIndex = indexBy(stalwartUsers, (user, field) => {
    if (field === "username") return user.username;
    if (field === "email") return user.email;
    return user.displayName;
  });
  const linkedStalwartIds = new Set<string>();
  const rows: DirectoryUser[] = [];

  for (const ldapUser of ldapUsers) {
    const candidates = new Map<string, StalwartUser>();
    for (const field of ["username", "email", "name"] as const) {
      const value = normalize(
        field === "username" ? ldapUser.username :
          field === "email" ? ldapUser.email : ldapUser.displayName,
      );
      if (!value) continue;

      const ldapMatches = ldapIndex.get(field)?.get(value) ?? [];
      const stalwartMatches = stalwartIndex.get(field)?.get(value) ?? [];
      if (ldapMatches.length === 1 && stalwartMatches.length === 1) {
        candidates.set(stalwartMatches[0].id, stalwartMatches[0]);
      }
    }

    const matched = candidates.size === 1 ? [...candidates.values()][0] : undefined;
    if (matched && !linkedStalwartIds.has(matched.id)) {
      linkedStalwartIds.add(matched.id);
      rows.push({
        key: matched.id,
        username: ldapUser.username,
        displayName: ldapUser.displayName || matched.displayName,
        email: ldapUser.email || matched.email,
        inLdap: true,
        stalwart: matched,
        cryptpad: null,
        createdAt: ldapUser.createdAt,
        state: 'active',

      });
    } else {
      rows.push({
        key: `ldap:${normalize(ldapUser.username) ?? ldapUser.username}`,
        username: ldapUser.username,
        displayName: ldapUser.displayName,
        email: ldapUser.email,
        inLdap: true,
        stalwart: null,
        cryptpad: null,
        createdAt: ldapUser.createdAt,
        state: 'active',
      });
    }
  }

  for (const user of stalwartUsers) {
    if (linkedStalwartIds.has(user.id)) continue;
    rows.push({
      key: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      inLdap: false,
      stalwart: user,
      cryptpad: null,
      createdAt: null,
      state: 'active',
    });
  }

  return mergeCryptPadUsers(rows, cryptPadUsers, cryptPadDomain, cryptpadActiveCustomQuotas);
}