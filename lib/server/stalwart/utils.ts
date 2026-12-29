export type StalwartRoleDefinition = {
  id: string;
  description?: string | null;
};

export type StalwartRoleAssignment = {
  "@type": "User" | "Admin" | "Custom";
  roleIds?: Record<string, boolean>;
};

export type StalwartQuotas = Record<string, number>;

export const MAX_DISK_QUOTA_KEY = "maxDiskQuota";
export const BYTES_PER_GB = 1024 ** 3;

const ADMIN_ROLE_NAMES = new Set([
  "system administrator",
  "administrator role",
]);

function normalizeRoleName(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en-US");
}

export function isAdministratorRole(role: StalwartRoleDefinition) {
  return [role.id, role.description]
    .filter((value): value is string => typeof value === "string")
    .some((value) => ADMIN_ROLE_NAMES.has(normalizeRoleName(value)));
}

export function hasAdministratorRoleAssignment(
  assignment: StalwartRoleAssignment,
  administratorRoleIds: ReadonlySet<string>,
) {
  if (assignment["@type"] === "Admin") return true;
  if (assignment["@type"] !== "Custom") return false;

  return Object.entries(assignment.roleIds ?? {}).some(
    ([roleId, enabled]) => enabled && administratorRoleIds.has(roleId),
  );
}

export function extractMaxDiskQuota(
  quotas?: Record<string, number> | null,
): number | null {
  if (!quotas) return null;
  const raw = quotas[MAX_DISK_QUOTA_KEY];
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? raw
    : null;
}

export function gbToBytes(gb: number): number {
  return Math.round(gb * BYTES_PER_GB);
}

export function bytesToGbInput(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return "";
  const gb = bytes / BYTES_PER_GB;
  return Number(gb.toFixed(2)).toString();
}