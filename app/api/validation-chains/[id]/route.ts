import { NextRequest, NextResponse } from "next/server";
import { requireAdministratorSession } from "@/lib/server/require-authorized-session";
import {
  deleteValidationChain,
  isValidUuid,
} from "@/lib/server/core-api/validation-chains";
import { createDiagnosticContext } from "@/lib/server/diagnostics";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(request: NextRequest, context: RouteContext) {
  const diagnosticContext = createDiagnosticContext("valid_chain.delete");
  const authResult = await requireAdministratorSession(diagnosticContext);
  if (authResult instanceof NextResponse) return authResult;

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid id format." }, { status: 400 });
  }

  try {
    const result = await deleteValidationChain(id);
    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status || 500 },
      );
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to delete validation chain.",
      },
      { status: 500 },
    );
  }
}