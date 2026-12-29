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


const PAGE_SIZE = 500;


type CoreAPIInternalDirectoryUser = {
  id: string;
  email: string;// in fact, this is username 
  createdAt?: string;
  updatedAt?: string;
  tokenVersion?: number;
  state?: string;
  unlockCode?: string;
  cpSsoSeed?: string | null;
  cpPublicKey?: string | null;
};

type InternalUsersResponse = {
  users?: CoreAPIInternalDirectoryUser[];
  limit?: number;
  count?: number;
};

function configuration() {
  const domain = process.env.CRYPTPAD_DOMAIN?.trim();
  if (!domain) {
    throw new ServiceError("CRYPTPAD_DOMAIN must be a valid host name.", 503);
  }

  const internalApiUrl = (
    process.env.INTERNAL_API_URL ?? "http://localhost:8080"
  ).replace(/\/+$/, "");

  const internalSecret = process.env.INTERNAL_SECRET;
  if (!internalSecret) {
    throw new ServiceError("INTERNAL_SECRET is not configured.", 503);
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
    internalApiUrl,
    internalSecret,
    decreeFilePath,
  };
}

async function fetchAllInternalUsers(
  baseUrl: string,
  secret: string,
  context: DiagnosticContext,
): Promise<InternalDirectoryUser[]> {
  const allUsers: InternalDirectoryUser[] = [];
  let offset = 0;

  while (true) {
    const url = `${baseUrl}/api/internal/users?limit=${PAGE_SIZE}&offset=${offset}`;
    const response = await fetch(url, {
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${secret}`,
      },
    });

    if (!response.ok) {
      logDiagnostic(context, "cryptpad.internal_api.failed", "error", {
        status: response.status,
        result: "failure",
      });
      throw new ServiceError(
        `Internal users API failed with status ${response.status}.`,
        502,
      );
    }

    const payload = (await response.json()) as InternalUsersResponse;
    const pageUsers: InternalDirectoryUser[] = Array.isArray(payload.users)
      ? payload.users.map(({ email, ...rest }) => ({
          ...rest,
          username: email,
        }))
      : [];

    allUsers.push(...pageUsers);

    if (pageUsers.length < PAGE_SIZE) {
      break;
    }
    offset += pageUsers.length;
  }

  return allUsers;
}

export async function listCryptPadUsers(
  context: DiagnosticContext = createDiagnosticContext("cryptpad.users.list"),
): Promise<{ users: InternalDirectoryUser[]; domain: string; activeCustomQuotas: Map<string, CryptPadQuotaInfo>;
}> {
  const startedAt = Date.now();
  const { domain, internalApiUrl, internalSecret, decreeFilePath } = configuration();

  logDiagnostic(context, "cryptpad.internal_api.fetch_started");

  let users: InternalDirectoryUser[];
  try {
    users = await fetchAllInternalUsers(
      internalApiUrl,
      internalSecret,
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
