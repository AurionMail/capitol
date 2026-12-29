import { NextRequest, NextResponse } from "next/server";
import { requireAdministratorSession } from "@/lib/server/require-authorized-session";
import {
  disableValidationChain,
  isValidUuid,
} from "@/lib/server/core-api/validation-chains";
import { createDiagnosticContext } from "@/lib/server/diagnostics";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: NextRequest, context: RouteContext) {
  const DiagnosticContext = createDiagnosticContext("valid_chain.disable");
  const authResult = await requireAdministratorSession(DiagnosticContext);
  if (authResult instanceof NextResponse) return authResult;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid id format." }, { status: 400 });
  }

  try {
    const result = await disableValidationChain(id);
    if (result.error || !result.data) {
      return NextResponse.json(
        { error: result.error ?? "Failed to disable validation chain." },
        { status: result.status || 500 },
      );
    }

    return NextResponse.json(result.data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to disable validation chain.",
      },
      { status: 500 },
    );
  }
}