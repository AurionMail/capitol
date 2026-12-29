import { errorResponse } from "@/lib/server/errors";
import { mergeDirectoryUsers } from "@/lib/server/directory-users";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { listCryptPadUsers } from "@/lib/server/cryptpad";
import { listLdapUsers } from "@/lib/server/ldap";
import { requireAdministratorSession } from "@/lib/server/require-authorized-session";
import { listStalwartUsers } from "@/lib/server/stalwart";
import { hasCryptPadAccount } from "@/lib/server/cryptpad-utils";

export const runtime = "nodejs";

export async function GET() {
  const context = createDiagnosticContext("users.list");
  const startedAt = Date.now();
  logDiagnostic(context, "users.list.started");
  try {
    await requireAdministratorSession(context);
    const [ldapUsers, stalwart, cryptPad] = await Promise.all([
      listLdapUsers(context),
      listStalwartUsers(context),
      listCryptPadUsers(context),
    ]);

    const users = mergeDirectoryUsers(
      ldapUsers,
      stalwart.users,
      cryptPad.users,
      cryptPad.domain,
      cryptPad.activeCustomQuotas,
    );
    const matchedUsers = users.filter((user) => user.inLdap && user.stalwart).length;
    const cryptpadUsersCount = cryptPad.users.filter(hasCryptPadAccount).length;

    logDiagnostic(context, "users.list.merged", "info", {
      ldapUsers: ldapUsers.length,
      stalwartUsers: stalwart.users.length,
      cryptpadUsers: cryptpadUsersCount,
      matchedUsers,
      unmatchedUsers: users.length - matchedUsers,
    });
    logDiagnostic(context, "users.list.completed", "info", {
      count: users.length,
      durationMs: Date.now() - startedAt,
      result: "success",
    });
    return Response.json({
      users,
      roles: stalwart.roles,
    }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) { console.log(error);
    logDiagnostic(context, "users.list.failed", "error", {
      ...safeErrorFields(error),
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    return errorResponse(error, "Unable to retrieve LDAP and Stalwart users.");
  }
}
