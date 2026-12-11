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
  CryptPadQuotaInfo,
  readActiveCustomQuotas,
  scanCryptPadUserDirectory,
  type CryptPadUserRecord,
} from "@/lib/server/cryptpad-utils";

const DOMAIN_PATTERN =
  /^(?=.{1,253}$)(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)(?:\.(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?))*$/;

function configuration() {
  const configuredDataDirectory = process.env.CRYPTPAD_DATA_DIR;
  const domain = process.env.CRYPTPAD_DOMAIN?.trim();
  if (!configuredDataDirectory) {
    throw new ServiceError("CRYPTPAD_DATA_DIR is not configured.", 503);
  }
  if (!isAbsolute(configuredDataDirectory)) {
    throw new ServiceError("CRYPTPAD_DATA_DIR must be an absolute path.", 503);
  }
  if (!domain || !DOMAIN_PATTERN.test(domain)) {
    throw new ServiceError("CRYPTPAD_DOMAIN must be a valid host name.", 503);
  }

  const rootDir = resolve(configuredDataDirectory);
  return {
    usersDirectory: join(rootDir, "data", "users"),
    decreeFilePath: join(rootDir, "decrees", "decree.ndjson"),
    domain: domain.toLocaleLowerCase("en-US"),
  };
}

export async function listCryptPadUsers(
  context: DiagnosticContext = createDiagnosticContext("cryptpad.users.list"),
): Promise<{ users: CryptPadUserRecord[]; domain: string, activeCustomQuotas: Map<string, CryptPadQuotaInfo> }> {
  const startedAt = Date.now();
  const { usersDirectory, decreeFilePath, domain } = configuration();
  logDiagnostic(context, "cryptpad.storage.scan_started");

  let scan;
  try {
    scan = await scanCryptPadUserDirectory(usersDirectory);
  } catch (error) {
    logDiagnostic(context, "cryptpad.storage.scan_failed", "error", {
      ...safeErrorFields(error),
      durationMs: Date.now() - startedAt,
      result: "failure",
    });
    throw new ServiceError("Unable to read CryptPad user storage.", 502);
  }

  if (scan.invalidRecords > 0) {
    logDiagnostic(context, "cryptpad.storage.invalid_records", "warn", {
      count: scan.invalidRecords,
      result: "rejected",
    });
  }
  if (scan.unreadableRecords > 0) {
    logDiagnostic(context, "cryptpad.storage.unreadable_records", "warn", {
      count: scan.unreadableRecords,
      result: "failure",
    });
  }
  if (scan.duplicateUsers > 0) {
    logDiagnostic(context, "cryptpad.storage.duplicate_usernames", "warn", {
      count: scan.duplicateUsers,
      result: "rejected",
    });
  }

  logDiagnostic(context, "cryptpad.storage.scan_completed", "info", {
    count: scan.users.length,
    durationMs: Date.now() - startedAt,
    result: "success",
  });
  const activeCustomQuotas = await readActiveCustomQuotas(decreeFilePath);
  return { users: scan.users, domain, activeCustomQuotas };
}
