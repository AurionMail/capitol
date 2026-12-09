import { errorResponse } from "@/lib/server/errors";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
} from "@/lib/server/diagnostics";
import { createLdapUser, type NewLdapUser } from "@/lib/server/ldap";
import { requireAdministratorSession } from "@/lib/server/require-authorized-session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const context = createDiagnosticContext("ldap.create");
  const startedAt = Date.now();
  logDiagnostic(context, "ldap.create.requested");
  try {
    await requireAdministratorSession(context);
  } catch (error) { console.log(error);
    logDiagnostic(context, "ldap.create.authorization_failed", "warn", {
      ...safeErrorFields(error),
      result: "rejected",
    });
    return errorResponse(error, "Administrator access required.");
  }

  let body: Partial<NewLdapUser>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      logDiagnostic(context, "ldap.create.validation_failed", "warn", {
        step: "json_object",
        result: "rejected",
      });
      return Response.json(
        { error: "The request body must be a JSON object." },
        { status: 400 },
      );
    }
    body = parsed as Partial<NewLdapUser>;
  } catch {
    logDiagnostic(context, "ldap.create.validation_failed", "warn", {
      step: "json_parse",
      result: "rejected",
    });
    return Response.json({ error: "The request body must be valid JSON." }, { status: 400 });
  }

  let username = typeof body.username === "string" ? body.username.trim() : "";

  const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
  const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = body.password;

  if (!username && email) {
    // If no username is provided, use the local part of the email
    username = email.split("@")[0];
  }
  if (typeof password !== "string" || password.length < 8) {
    logDiagnostic(context, "ldap.create.validation_failed", "warn", {
      step: "required_fields",
      result: "rejected",
    });
    return Response.json(
      { error: "A password of at least 8 characters is required." },
      { status: 400 },
    );
  }
  if (typeof email !== "string") {
    logDiagnostic(context, "ldap.create.validation_failed", "warn", {
      step: "email_type",
      result: "rejected",
    });
    return Response.json({ error: "Email address must be a string." }, { status: 400 });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    logDiagnostic(context, "ldap.create.validation_failed", "warn", {
      step: "email_format",
      result: "rejected",
    });
    return Response.json({ error: "Email address is invalid." }, { status: 400 });
  }

  try {
    await createLdapUser({
      username,
      firstName,
      lastName,
      ...(email ? { email } : {}),
      password,
    }, context);
    logDiagnostic(context, "ldap.create.request_completed", "info", {
      durationMs: Date.now() - startedAt,
      result: "success",
    });
    return Response.json({ created: true }, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) { console.log(error);
    logDiagnostic(context, "ldap.create.request_failed", "error", {
      ...safeErrorFields(error),
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    return errorResponse(error, "Unable to create the LDAP user.");
  }
}
