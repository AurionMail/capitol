import "server-only";

import type { DirectoryEnricher, StalwartUserData } from "../types";
import { loadStalwartDirectory } from "@/lib/server/stalwart/client";

export const STALWART_ROLES_SHARED_KEY = "stalwart.roles";

export const stalwartEnricher: DirectoryEnricher<StalwartUserData> = {
  serviceName: "stalwart",
  policy: {
    pivots: [
      { kind: "username", strictUnique: true },
      { kind: "email", strictUnique: true },
      { kind: "name", strictUnique: true },
    ],
    includeOrphans: false,
  },

  async load(ctx) {
    const directory = await loadStalwartDirectory(ctx.diagnostic);
    ctx.shared.set(STALWART_ROLES_SHARED_KEY, directory.roles);

    return {
      items: directory.users,
      extractPivot: (item, kind) => {
        if (kind === "username") return item.username;
        if (kind === "email") return item.email;
        if (kind === "name") return item.displayName;
        return null;
      },
      meta: { count: directory.users.length },
    };
  },

  apply(user, matched) {
    if (!matched) return user;
    return {
      ...user,
      key: matched.id,
      displayName: user.displayName || matched.displayName,
      email: user.email || matched.email,
      sources: {
        ...user.sources,
        stalwart: matched,
      },
    };
  },
};