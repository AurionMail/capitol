import { errorResponse } from "@/lib/server/errors";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { requireAdministratorSession } from "@/lib/server/require-authorized-session";
import { loadStalwartDirectory } from "@/lib/server/stalwart/client";

export const runtime = "nodejs";

export async function GET() {
  const context = createDiagnosticContext("stalwart.list");
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.list.requested");

  try {
    await requireAdministratorSession(context);
    const { users, roles } = await loadStalwartDirectory(context);

    logDiagnostic(context, "stalwart.list.request_completed", "info", {
      count: users.length,
      durationMs: Date.now() - startedAt,
      result: "success",
    });

    return Response.json(
      { users, roles },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    logDiagnostic(context, "stalwart.list.request_failed", "error", {
      ...safeErrorFields(error),
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    return errorResponse(error, "Unable to retrieve Stalwart users.");
  }
}