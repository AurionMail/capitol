import { errorResponse } from "@/lib/server/errors";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { requireAdministratorSession } from "@/lib/server/require-authorized-session";
import { listStalwartUsers } from "@/lib/server/stalwart";

export const runtime = "nodejs";

export async function GET() {
  const context = createDiagnosticContext("stalwart.list");
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.list.requested");
  try {
    await requireAdministratorSession(context);
    const result = await listStalwartUsers(context);
    logDiagnostic(context, "stalwart.list.request_completed", "info", {
      count: result.users.length,
      durationMs: Date.now() - startedAt,
      result: "success",
    });
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) { console.log(error);
    logDiagnostic(context, "stalwart.list.request_failed", "error", {
      ...safeErrorFields(error),
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    return errorResponse(error, "Unable to retrieve Stalwart users.");
  }
}
