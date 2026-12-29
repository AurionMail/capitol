import "server-only";

import { cookies } from "next/headers";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { ServiceError } from "@/lib/server/errors";
import { hasStalwartAdministratorRole } from "@/lib/server/stalwart/auth";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export async function requireAdministratorSession(
  context = createDiagnosticContext("auth.admin_authorization"),
) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) {
    logDiagnostic(context, "auth.session.missing", "warn", {
      result: "rejected",
    });
    throw new ServiceError("Authentication required.", 401);
  }

  let session: Awaited<ReturnType<typeof verifySessionToken>>;
  try {
    session = await verifySessionToken(token);
  } catch (error) { console.log(error);
    logDiagnostic(context, "auth.session.invalid", "warn", {
      ...safeErrorFields(error),
      result: "rejected",
    });
    throw new ServiceError("Session is invalid or has expired.", 401);
  }

  let isAdministrator: boolean;
  try {
    isAdministrator = await hasStalwartAdministratorRole(session.username, context);
  } catch (error) { console.log(error);
    logDiagnostic(context, "auth.admin_role_check.failed", "error", {
      ...safeErrorFields(error),
      result: "failure",
    });
    throw error;
  }
  if (!isAdministrator) {
    logDiagnostic(context, "auth.admin_role_check.denied", "warn", {
      result: "rejected",
    });
    throw new ServiceError(
      "This account does not have an administrator role.",
      403,
    );
  }

  logDiagnostic(context, "auth.admin_role_check.succeeded");
  return session;
}
