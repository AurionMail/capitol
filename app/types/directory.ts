export type RoleAssignment = {
  "@type": "User" | "Admin" | "Custom";
  roleIds?: Record<string, boolean>;
};

export type StalwartRole = {
  id: string;
  name: string;
};

export type StalwartQuotas = Record<string, number>;

export type DashboardSection = "users" | "validation-chains" | "reserved-names";

export type ReservedNameEntry = {
  username: string;
  line: number;
};

export type StalwartUser = {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  assignment: RoleAssignment;
  roleLabel: string;
  quotas?: StalwartQuotas;
  maxDiskQuota: number | null;
  usedDiskQuota: number | null;
};


export type ValidationChain = {
  id: string;
  validation_chain: string;
  comment: string;
  usage_count: number;
  enabled: boolean;
  max_usage: number | null;
  created_at: string;
  updated_at: string;
};

export type SortKey = "name-asc" | "name-desc" | "created-desc" | "created-asc";
export type PresenceFilter = "all" | "present" | "missing";

export type RoleSelection = {
  type: "User" | "Admin" | "Custom";
  roleIds?: string[];
};

export type DiskQuotaUpdatePayload = {
  ids: string[];
  maxDiskQuota: number | null;
};

export type CryptPadQuotaInfo = {
  limit: number | null;
  plan?: string;
  note?: string;
};

export type StalwartUserData = {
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

export type CoreApiUserData = {
  id: string;
  username: string;
  state: string;
  createdAt?: string;
  updatedAt?: string;
  tokenVersion?: number;
  unlockCode?: string;
  cpSsoSeed?: string | null;
  cpPublicKey?: string | null;
};

export type CryptPadUserData = {
  copyValue: string;
  state: string;
  hasCustomQuota: boolean;
  quota: CryptPadQuotaInfo | null;
};

export type DirectoryUser = {
  key: string;
  username: string;
  displayName: string;
  email: string | null;
  state: string;
  createdAt: string | null;
  sources: {
    ldap: boolean;
    stalwart: StalwartUserData | null;
    coreApi: CoreApiUserData | null;
    cryptpad: CryptPadUserData | null;
    extensions?: Record<string, unknown>;
  };
};

export type MergePivotKind = "username" | "email" | "name" | "custom";