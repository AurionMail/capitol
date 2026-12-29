import "server-only";

import { createDiagnosticContext } from "@/lib/server/diagnostics";
import { hasAdministratorRoleAssignment } from "@/lib/server/stalwart/utils";
import { normalizeKey } from "@/lib/server/directory/normalize";
import { loadStalwartDirectory } from "./client";

export async function hasStalwartAdministratorRole(
  username: string,
  context = createDiagnosticContext("stalwart.authorization"),
): Promise<boolean> {
  const directory = await loadStalwartDirectory(context);
  const normalizedUsername = normalizeKey(username);
  if (!normalizedUsername) return false;

  const user = directory.users.find(
    (account) => normalizeKey(account.username) === normalizedUsername,
  );
  if (!user) return false;

  return hasAdministratorRoleAssignment(user.assignment, directory.administratorRoleIds);
}