import { errorResponse } from "@/lib/server/errors";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { requireAdministratorSession } from "@/lib/server/require-authorized-session";
import { setStalwartUserRole } from "@/lib/server/stalwart/mutations";
import type { RoleSelection } from "@/lib/server/directory/types";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function parseJsonObject(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  return raw as Record<string, unknown>;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const context = createDiagnosticContext("stalwart.role.update");
  const startedAt = Date.now();
  logDiagnostic(context, "stalwart.role_update.requested");

  try {
    await requireAdministratorSession(context);
  } catch (error) {
    logDiagnostic(context, "stalwart.role_update.authorization_failed", "warn", {
      ...safeErrorFields(error),
      result: "rejected",
    });
    return errorResponse(error, "Administrator access required.");
  }

  const { id } = await params;
  if (!id || id.trim().length === 0 || id.length > 255) {
    logDiagnostic(context, "stalwart.role_update.validation_failed", "warn", {
      step: "account_id",
      result: "rejected",
    });
    return Response.json({ error: "Invalid user ID." }, { status: 400 });
  }

  let parsedBody: Record<string, unknown> | null;
  try {
    const raw: unknown = await request.json();
    parsedBody = parseJsonObject(raw);
    if (!parsedBody) {
      logDiagnostic(context, "stalwart.role_update.validation_failed", "warn", {
        step: "json_object",
        result: "rejected",
      });
      return Response.json(
        { error: "The request body must be a JSON object." },
        { status: 400 },
      );
    }
  } catch {
    logDiagnostic(context, "stalwart.role_update.validation_failed", "warn", {
      step: "json_parse",
      result: "rejected",
    });
    return Response.json(
      { error: "The request body must be valid JSON." },
      { status: 400 },
    );
  }

  const body = parsedBody as Partial<RoleSelection>;

  if (body.type !== "User" && body.type !== "Admin" && body.type !== "Custom") {
    logDiagnostic(context, "stalwart.role_update.validation_failed", "warn", {
      step: "role_type",
      result: "rejected",
    });
    return Response.json({ error: "Invalid Stalwart role type." }, { status: 400 });
  }

  if (
    body.type === "Custom" &&
    (!Array.isArray(body.roleIds) ||
      body.roleIds.length === 0 ||
      body.roleIds.length > 50 ||
      body.roleIds.some(
        (roleId) =>
          typeof roleId !== "string" || roleId.trim().length === 0 || roleId.length > 255,
      ))
  ) {
    logDiagnostic(context, "stalwart.role_update.validation_failed", "warn", {
      step: "custom_role_ids",
      roleType: body.type,
      result: "rejected",
    });
    return Response.json(
      { error: "Select at least one valid Stalwart role." },
      { status: 400 },
    );
  }

  const selection: RoleSelection =
    body.type === "Custom"
      ? { type: "Custom", roleIds: body.roleIds }
      : { type: body.type };

  try {
    await setStalwartUserRole(id, selection, context);
    logDiagnostic(context, "stalwart.role_update.request_completed", "info", {
      roleType: body.type,
      durationMs: Date.now() - startedAt,
      result: "success",
    });

    return Response.json(
      { updated: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    logDiagnostic(context, "stalwart.role_update.request_failed", "error", {
      ...safeErrorFields(error),
      roleType: body.type,
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    return errorResponse(error, "Unable to update the Stalwart role.");
  }
}