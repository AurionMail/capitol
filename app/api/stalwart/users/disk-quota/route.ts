import { errorResponse } from "@/lib/server/errors";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { requireAdministratorSession } from "@/lib/server/require-authorized-session";
import { setStalwartUsersDiskQuotaBulk } from "@/lib/server/stalwart";
import type { DiskQuotaUpdatePayload } from "@/app/types/directory";

export const runtime = "nodejs";

const MAX_BATCH_SIZE = 500;

export async function PATCH(request: Request) {
  const context = createDiagnosticContext("stalwart.quota.update");
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.quota_update.requested");

  try {
    await requireAdministratorSession(context);
  } catch (error) {
    console.log(error);
    logDiagnostic(context, "stalwart.quota_update.authorization_failed", "warn", {
      ...safeErrorFields(error),
      result: "rejected",
    });
    return errorResponse(error, "Administrator access required.");
  }

  let body: Partial<DiskQuotaUpdatePayload>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      logDiagnostic(context, "stalwart.quota_update.validation_failed", "warn", {
        step: "json_object",
        result: "rejected",
      });
      return Response.json({ error: "The request body must be a JSON object." }, { status: 400 });
    }
    body = parsed as Partial<DiskQuotaUpdatePayload>;
  } catch {
    logDiagnostic(context, "stalwart.quota_update.validation_failed", "warn", {
      step: "json_parse",
      result: "rejected",
    });
    return Response.json({ error: "The request body must be valid JSON." }, { status: 400 });
  }

  if (
    !Array.isArray(body.ids) ||
    body.ids.length === 0 ||
    body.ids.length > MAX_BATCH_SIZE ||
    body.ids.some((id) => typeof id !== "string" || id.trim().length === 0 || id.length > 255)
  ) {
    logDiagnostic(context, "stalwart.quota_update.validation_failed", "warn", {
      step: "account_ids",
      result: "rejected",
    });
    return Response.json(
      { error: "Provide between 1 and 500 valid Stalwart account IDs." },
      { status: 400 },
    );
  }

  const quota = body.maxDiskQuota;
  const isValidQuota =
    quota === null ||
    (typeof quota === "number" && Number.isInteger(quota) && quota >= 0);

  if (!isValidQuota) {
    logDiagnostic(context, "stalwart.quota_update.validation_failed", "warn", {
      step: "max_disk_quota",
      result: "rejected",
    });
    return Response.json(
      { error: "maxDiskQuota must be a non-negative integer in bytes or null." },
      { status: 400 },
    );
  }

  try {
    await setStalwartUsersDiskQuotaBulk(body.ids, quota, context);

    return Response.json(
      { updated: true, count: body.ids.length },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.log(error);
    logDiagnostic(context, "stalwart.quota_update.request_failed", "error", {
      ...safeErrorFields(error),
      count: body.ids.length,
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    return errorResponse(error, "Unable to update Stalwart disk quota.");
  }
}