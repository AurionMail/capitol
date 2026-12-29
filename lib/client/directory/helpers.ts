import type { DirectoryUser, PresenceFilter, RoleAssignment, RoleSelection } from "@/app/types/directory";

export function userRoleKeys(user: DirectoryUser): string[] {
  const assignment = user.sources.stalwart?.assignment;
  if (!assignment) return ["none"];
  if (assignment["@type"] === "Custom") {
    return Object.keys(assignment.roleIds ?? {}).map((id) => `role:${id}`);
  }
  return [assignment["@type"]];
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

export function matchesPresence(filter: PresenceFilter, present: boolean): boolean {
  return filter === "all" || (filter === "present") === present;
}

export function selectionKey(assignment: RoleAssignment): string {
  if (assignment["@type"] !== "Custom") return assignment["@type"];
  return `Custom:${encodeURIComponent(JSON.stringify(Object.keys(assignment.roleIds ?? {})))}`;
}

export function selectionFromKey(key: string): RoleSelection {
  if (key === "User" || key === "Admin") return { type: key };
  const encoded = key.slice("Custom:".length);
  return { type: "Custom", roleIds: JSON.parse(decodeURIComponent(encoded)) as string[] };
}