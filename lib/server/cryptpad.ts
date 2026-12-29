import "server-only";

import { isAbsolute, join, resolve } from "node:path";
import { ServiceError } from "@/lib/server/errors";
import {
  createDiagnosticContext,
  logDiagnostic,
  safeErrorFields,
  type DiagnosticContext,
} from "@/lib/server/diagnostics";
import {
  readActiveCustomQuotas,
  type CryptPadQuotaInfo,
  type InternalDirectoryUser,
} from "@/lib/server/cryptpad-utils";
import { fetchAllInternalUsers } from "./core-api/users";


function configuration() {
  const domain = process.env.CRYPTPAD_DOMAIN?.trim();
  if (!domain) {
    throw new ServiceError("CRYPTPAD_DOMAIN must be a valid host name.", 503);
  }

  const configuredDecreeFile = process.env.CRYPTPAD_DECREE_PATH?.trim();
  let decreeFilePath: string | null = null;
  if (configuredDecreeFile) {
    decreeFilePath = resolve(configuredDecreeFile);
  } else if (process.env.CRYPTPAD_DATA_DIR) {
    if (!isAbsolute(process.env.CRYPTPAD_DATA_DIR)) {
      throw new ServiceError("CRYPTPAD_DATA_DIR must be an absolute path.", 503);
    }
    decreeFilePath = join(
      resolve(process.env.CRYPTPAD_DATA_DIR),
      "decrees",
      "decree.ndjson",
    );
  }

  return {
    domain: domain.toLocaleLowerCase("en-US"),
    decreeFilePath,
  };
}


export async function listCryptPadUsers(
  context: DiagnosticContext = createDiagnosticContext("cryptpad.users.list"),
): Promise<{ users: InternalDirectoryUser[]; domain: string; activeCustomQuotas: Map<string, CryptPadQuotaInfo>;
}> {
  const startedAt = Date.now();
  const { domain, decreeFilePath } = configuration();

  logDiagnostic(context, "cryptpad.internal_api.fetch_started");

  let users: InternalDirectoryUser[];
  try {
    users = await fetchAllInternalUsers(
      context,
    );
  } catch (error) {
    logDiagnostic(context, "cryptpad.internal_api.fetch_failed", "error", {
      ...safeErrorFields(error),
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    if (error instanceof ServiceError) throw error;
    throw new ServiceError("Unable to retrieve CryptPad users from internal API.", 502);
  }

  logDiagnostic(context, "cryptpad.internal_api.fetch_completed", "info", {
    durationMs: Date.now() - startedAt,
    result: "success",
  });
  const activeCustomQuotas = decreeFilePath ? await readActiveCustomQuotas(decreeFilePath) : new Map<string, CryptPadQuotaInfo>();
  return { users, domain, activeCustomQuotas };
}
