import { ServiceError } from "../errors";
import {
  logDiagnostic,
  type DiagnosticContext,
} from "@/lib/server/diagnostics";
import {
  type InternalDirectoryUser,
} from "@/lib/server/cryptpad-utils";
import { getBaseUrl, getInternalSecret, internalRequest } from "./common";

const PAGE_SIZE = 500;


type CoreAPIInternalDirectoryUser = {
  id: string;
  email: string;// in fact, this is username
  createdAt?: string;
  updatedAt?: string;
  tokenVersion?: number;
  state: string;
  unlockCode?: string;
  cpSsoSeed?: string | null;
  cpPublicKey?: string | null;
};

type InternalUsersResponse = {
  users?: CoreAPIInternalDirectoryUser[];
  limit?: number;
  count?: number;
};

export async function fetchAllInternalUsers(
  context: DiagnosticContext,
): Promise<InternalDirectoryUser[]> {
  const allUsers: InternalDirectoryUser[] = [];
  let offset = 0;

  while (true) {
    const query = `?limit=${PAGE_SIZE}&offset=${offset}`;
    const response = await internalRequest<InternalUsersResponse>(
      query,
      {},
      "/api/internal/users",
    );

    if (response.status < 200 || response.status >= 300 || !response.data) {
      logDiagnostic(context, "cryptpad.internal_api.failed", "error", {
        status: response.status,
        result: "failure",
        errorType: response.error,
      });
      throw new ServiceError(
        response.error ??
          `Internal users API failed with status ${response.status}.`,
        502,
      );
    }

    const rawUsers = Array.isArray(response.data.users)
      ? response.data.users
      : [];
    const pageUsers: InternalDirectoryUser[] = rawUsers.map(
      ({ email, ...rest }) => ({
        ...rest,
        username: email,
      }),
    );

    allUsers.push(...pageUsers);

    if (rawUsers.length < PAGE_SIZE) {
      break;
    }
    offset += rawUsers.length;
  }

  return allUsers;
}