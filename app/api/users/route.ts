import { errorResponse } from "@/lib/server/errors";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { requireAdministratorSession } from "@/lib/server/require-authorized-session";
import { buildDirectoryUsers } from "@/lib/server/directory/pipeline";

export const runtime = "nodejs";

export async function GET() {
  const context = createDiagnosticContext("users.list");
  const startedAt = Date.now();
  logDiagnostic(context, "users.list.started");

  try {
    await requireAdministratorSession(context);

    const { users, roles } = await buildDirectoryUsers(context);

    logDiagnostic(context, "users.list.completed", "info", {
      count: users.length,
      durationMs: Date.now() - startedAt,
      result: "success",
    });

    return Response.json(
      { users, roles },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    logDiagnostic(context, "users.list.failed", "error", {
      ...safeErrorFields(error),
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    return errorResponse(error, "Unable to retrieve directory users.");
  }
}