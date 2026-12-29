import "server-only";

import type { CoreApiUserData, DirectoryEnricher } from "../types";
import { fetchAllInternalUsers } from "@/lib/server/core-api/users";

export const CORE_API_USERS_SHARED_KEY = "coreApi.rawUsers";

export const coreApiEnricher: DirectoryEnricher<CoreApiUserData> = {
  serviceName: "core-api",
  policy: {
    pivots: [{ kind: "username", strictUnique: true }],
    includeOrphans: false,
  },

  async load(ctx) {
    const users = await fetchAllInternalUsers(ctx.diagnostic);
    ctx.shared.set(CORE_API_USERS_SHARED_KEY, users);

    return {
      items: users,
      extractPivot: (item, kind) => (kind === "username" ? item.username : null),
      meta: { count: users.length },
    };
  },

  apply(user, matched) {
    if (!matched) return user;
    return {
      ...user,
      state: matched.state,
      sources: {
        ...user.sources,
        coreApi: matched,
      },
    };
  },
};