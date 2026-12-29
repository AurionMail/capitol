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

export type DiskQuotaUpdatePayload = {
  ids: string[];
  maxDiskQuota: number | null;
};

export type CryptPadQuotaInfo = {
  limit: number | null;
  plan?: string;
  note?: string;
};

export type DirectoryUser = {
  key: string;
  username: string;
  displayName: string;
  email: string | null;
  state: string;
  inLdap: boolean;
  stalwart: StalwartUser | null;
  cryptpad: {
    copyValue: string;
    hasCustomQuota?: boolean;
    quota?: CryptPadQuotaInfo | null;
  } | null;
  createdAt: string | null;
};

export type RoleSelection = {
  type: "User" | "Admin" | "Custom";
  roleIds?: string[];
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