export type StalwartRoleDefinition = {
  id: string;
  description?: string | null;
};

export type StalwartRoleAssignment = {
  "@type": "User" | "Admin" | "Custom";
  roleIds?: Record<string, boolean>;
};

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
