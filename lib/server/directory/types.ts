import "server-only";

import type { DiagnosticContext } from "@/lib/server/diagnostics";
import type {
  CoreApiUserData,
  CryptPadQuotaInfo,
  CryptPadUserData,
  DirectoryUser,
  DiskQuotaUpdatePayload,
  MergePivotKind,
  PresenceFilter,
  RoleAssignment,
  RoleSelection,
  SortKey,
  StalwartQuotas,
  StalwartRole,
  StalwartUserData,
} from "../../../app/types/directory";

export type {
  CoreApiUserData,
  CryptPadQuotaInfo,
  CryptPadUserData,
  DirectoryUser,
  DiskQuotaUpdatePayload,
  MergePivotKind,
  PresenceFilter,
  RoleAssignment,
  RoleSelection,
  SortKey,
  StalwartQuotas,
  StalwartRole,
  StalwartUserData,
};

export type LdapSourceUser = {
  username: string;
  firstName: string | null;
  lastName: string | null;
  displayName: string;
  email: string | null;
  createdAt: string | null;
};

export type PivotExtractor<TUser> = (user: TUser) => string | null | undefined;

export type MergePolicy = {
  pivots: Array<{
    kind: MergePivotKind;
    strictUnique?: boolean;
  }>;
  includeOrphans?: boolean;
};

export type EnricherContext = {
  diagnostic: DiagnosticContext;
  shared: Map<string, unknown>;
};

export interface DirectoryEnricher<TServiceItem> {
  readonly serviceName: string;
  readonly policy: MergePolicy;

  load(ctx: EnricherContext): Promise<{
    items: TServiceItem[];
    extractPivot: (item: TServiceItem, kind: MergePivotKind) => string | null | undefined;
    meta?: Record<string, unknown>;
  }>;

  apply(
    user: DirectoryUser,
    matchedItem: TServiceItem | null,
    ctx: EnricherContext,
  ): DirectoryUser;
}