import { NextRequest, NextResponse } from "next/server";
import { requireAdministratorSession } from "@/lib/server/require-authorized-session";
import {
  createValidationChain,
  listValidationChains,
} from "@/lib/server/core-api/validation-chains";
import { createDiagnosticContext } from "@/lib/server/diagnostics";

export async function GET(request: NextRequest) {
  const context = createDiagnosticContext("valid_chain.list");
  const authResult = await requireAdministratorSession(context);
  if (authResult instanceof NextResponse) return authResult;

  try {
    const result = await listValidationChains();
    if (result.error || !result.data) {
      return NextResponse.json(
        { error: result.error ?? "Failed to list validation chains." },
        { status: result.status || 500 },
      );
    }
    return NextResponse.json({ items: result.data.items ?? [] }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to list validation chains.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const context = createDiagnosticContext("valid_chain.create");
  const authResult = await requireAdministratorSession(context);
  if (authResult instanceof NextResponse) return authResult;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const validationChain =
    typeof body.validation_chain === "string" ? body.validation_chain.trim() : "";
  if (!validationChain) {
    return NextResponse.json(
      { error: "Validation chain is required." },
      { status: 400 },
    );
  }

  const comment = typeof body.comment === "string" ? body.comment.trim() : "";
  const enabled = typeof body.enabled === "boolean" ? body.enabled : true;

  let maxUsage: number | null | undefined = undefined;
  if (body.max_usage !== undefined && body.max_usage !== null && body.max_usage !== "") {
    const parsedMax = Number(body.max_usage);
    if (!Number.isInteger(parsedMax) || parsedMax <= 0) {
      return NextResponse.json(
        { error: "Max usage must be a positive integer." },
        { status: 400 },
      );
    }
    maxUsage = parsedMax;
  }

  try {
    const result = await createValidationChain({
      validation_chain: validationChain,
      comment,
      enabled,
      ...(maxUsage !== undefined ? { max_usage: maxUsage } : {}),
    });

    if (result.error || !result.data) {
      return NextResponse.json(
        { error: result.error ?? "Failed to create validation chain." },
        { status: result.status || 500 },
      );
    }

    return NextResponse.json(result.data, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to create validation chain.",
      },
      { status: 500 },
    );
  }
}