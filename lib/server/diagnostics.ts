import "server-only";

export type DiagnosticContext = {
  requestId: string;
  operation: string;
};

type DiagnosticFields = {
  step?: string;
  durationMs?: number;
  status?: number;
  count?: number;
  page?: number;
  method?: string;
  result?: "success" | "failure" | "rejected";
  errorType?: string;
  errorCode?: string | number;
  httpStatus?: number;
  oauthError?: string;
  roleType?: "User" | "Admin" | "Custom";
  ldapUsers?: number;
  stalwartUsers?: number;
  cryptpadUsers?: number;
  matchedUsers?: number;
  unmatchedUsers?: number;
};

const SAFE_FIELD_NAMES = new Set<keyof DiagnosticFields>([
  "step",
  "durationMs",
  "status",
  "count",
  "page",
  "method",
  "result",
  "errorType",
  "errorCode",
  "httpStatus",
  "oauthError",
  "roleType",
  "ldapUsers",
  "stalwartUsers",
  "cryptpadUsers",
  "matchedUsers",
  "unmatchedUsers",
]);
const SAFE_LABEL = /^[A-Za-z0-9][A-Za-z0-9:._/-]{0,79}$/;

export function createDiagnosticContext(operation: string): DiagnosticContext {
  return {
    requestId: crypto.randomUUID(),
    operation: SAFE_LABEL.test(operation) ? operation : "unknown",
  };
}

export function safeErrorFields(error: unknown): Pick<
  DiagnosticFields,
  "errorType" | "errorCode" | "httpStatus" | "oauthError"
> {
  if (!error || typeof error !== "object") {
    return { errorType: typeof error };
  }

  const details = error as Record<string, unknown>;
  const fields: ReturnType<typeof safeErrorFields> = {
    errorType: error instanceof Error ? error.name : "UnknownError",
  };

  if (
    typeof details.code === "string" &&
    /^[A-Z0-9_]{1,64}$/.test(details.code)
  ) {
    fields.errorCode = details.code;
  } else if (typeof details.code === "number" && Number.isInteger(details.code)) {
    fields.errorCode = details.code;
  }
  if (typeof details.status === "number" && Number.isInteger(details.status)) {
    fields.httpStatus = details.status;
  }
  if (
    typeof details.error === "string" &&
    /^[a-z][a-z0-9_]{0,63}$/.test(details.error)
  ) {
    fields.oauthError = details.error;
  }

  return fields;
}

export function logDiagnostic(
  context: DiagnosticContext,
  event: string,
  level: "info" | "warn" | "error" = "info",
  fields: DiagnosticFields = {},
) {
  if(process.env.DEBUG == 'true'){
    const safeFields: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(fields)) {
      if (!SAFE_FIELD_NAMES.has(key as keyof DiagnosticFields)) continue;
      if (typeof value === "number" && Number.isFinite(value)) {
        safeFields[key] = value;
      } else if (typeof value === "string") {
        const isEnum =
          (key === "result" && ["success", "failure", "rejected"].includes(value)) ||
          (key === "roleType" && ["User", "Admin", "Custom"].includes(value));
        const isErrorMetadata =
          (key === "errorCode" && /^[A-Z0-9_]{1,64}$/.test(value)) ||
          (key === "oauthError" && /^[a-z][a-z0-9_]{0,63}$/.test(value));
        if (isEnum || isErrorMetadata || SAFE_LABEL.test(value)) {
          safeFields[key] = value;
        }
      }
    }

    console[level]("[app:diagnostic]", {
      timestamp: new Date().toISOString(),
      requestId: context.requestId,
      operation: context.operation,
      event: SAFE_LABEL.test(event) ? event : "unknown",
      ...safeFields,
    });
  }
}
