import { readFile } from "node:fs/promises";
import type { StalwartUser } from "@/lib/server/stalwart";

export type InternalDirectoryUser = {
  id: string;
  username: string;// in fact, this is username 
  createdAt?: string;
  updatedAt?: string;
  tokenVersion?: number;
  state?: string;
  unlockCode?: string;
  cpSsoSeed?: string | null;
  cpPublicKey?: string | null;
};

export type CryptPadQuotaInfo = {
  limit: number | null;
  plan?: string;
  note?: string;
};

export type CryptPadMembership = {
  copyValue: string;
  hasCustomQuota?: boolean;
  quota?: CryptPadQuotaInfo | null;
};

type DirectoryUserForCryptPad = {
  key: string;
  username: string;
  displayName: string;
  email: string | null;
  createdAt: string | null;
  inLdap: boolean;
  stalwart: StalwartUser | null;
  cryptpad?: CryptPadMembership | null;
};

type MergedDirectoryUser = Omit<DirectoryUserForCryptPad, "cryptpad"> & {
  cryptpad: CryptPadMembership | null;
};

export function normalizeEmail(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLocaleLowerCase("en-US");
  return normalized.length > 0 ? normalized : null;
}

export function hasCryptPadAccount(
  user: Pick<InternalDirectoryUser, "cpSsoSeed" | "cpPublicKey">,
): user is InternalDirectoryUser & { cpSsoSeed: string; cpPublicKey: string } {
  return (
    typeof user.cpSsoSeed === "string" &&
    user.cpSsoSeed.trim().length > 0 &&
    typeof user.cpPublicKey === "string" &&
    user.cpPublicKey.trim().length > 0
  );
}

export function formatCryptPadPublicKey(
  usernameOrLocalPart: string,
  domain: string,
  edPublic: string,
): string {
  return `[${usernameOrLocalPart}@${domain}/${edPublic}]`;
}

function localPartFromEmail(email: string, fallback: string): string {
  const atIndex = email.indexOf("@");
  return atIndex > 0 ? email.slice(0, atIndex) : fallback;
}

function canonicalKey(key: string): string {
  return key.trim().replaceAll("-", "+").replaceAll("_", "/");
}

export function mergeCryptPadUsers(
  directoryUsers: DirectoryUserForCryptPad[],
  internalUsers: InternalDirectoryUser[],
  domain: string,
  activeCustomQuotas: Map<string, CryptPadQuotaInfo> = new Map(),
): MergedDirectoryUser[] {
  const cryptPadByUsername = new Map<
    string,
    { username: string; cpSsoSeed: string; cpPublicKey: string }
  >();

  for (const user of internalUsers) {
    if (!hasCryptPadAccount(user)) continue;
  

    cryptPadByUsername.set(user.username, {
      username: user.username,
      cpSsoSeed: user.cpSsoSeed.trim(),
      cpPublicKey: user.cpPublicKey.trim(),
    });
  }

  const getQuotaForKey = (publicKey: string) => {
    const quota = activeCustomQuotas.get(canonicalKey(publicKey));
    return {
      hasCustomQuota: Boolean(quota),
      quota: quota ?? null,
    };
  };

  return directoryUsers
    .map((user) => {
      const candidates = [
        user.username].filter((value): value is string => value !== null);

      const matched = candidates
        .map((username) => cryptPadByUsername.get(username))
        .find((entry) => entry !== undefined);

      if (!matched) {
        return { ...user, cryptpad: null };
      }

      const localPart =  user.username;
      return {
        ...user,
        cryptpad: {
          copyValue: formatCryptPadPublicKey(
            localPart,
            domain,
            matched.cpPublicKey,
          ),
          ...getQuotaForKey(matched.cpPublicKey),
        },
      };
    })
    .sort((left, right) => left.displayName.localeCompare(right.displayName));
}

function extractPublicKey(rawTarget: unknown): string | null {
  if (typeof rawTarget !== "string") return null;
  let value = rawTarget.trim();
  if (value.startsWith("[") && value.endsWith("]")) {
    value = value.slice(1, -1).trim();
  }

  const slashIndex = value.indexOf("/");
  const atIndex = value.indexOf("@");
  if (slashIndex !== -1 && atIndex !== -1 && atIndex < slashIndex) {
    value = value.slice(slashIndex + 1).trim();
  }

  return value.length > 0 ? value : null;
}

type QuotaDecreeEvent = {
  type: "SET_QUOTA" | "RM_QUOTA";
  key: string;
  timestamp: number;
  quota?: CryptPadQuotaInfo;
};

export async function readActiveCustomQuotas(
  decreeFilePath: string,
): Promise<Map<string, CryptPadQuotaInfo>> {
  const activeByCanonicalKey = new Map<string, CryptPadQuotaInfo>();

  let rawContent: string;
  try {
    rawContent = await readFile(decreeFilePath, "utf8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      return activeByCanonicalKey;
    }
    throw error;
  }

  const events: QuotaDecreeEvent[] = [];
  const lines = rawContent.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      continue;
    }

    if (!Array.isArray(parsed) || parsed.length < 2) continue;
    const [eventType, payload, , rawTs] = parsed;
    if (eventType !== "SET_QUOTA" && eventType !== "RM_QUOTA") continue;
    if (!Array.isArray(payload) || payload.length < 1) continue;

    const extractedKey = extractPublicKey(payload[0]);
    if (!extractedKey) continue;

    const timestamp = typeof rawTs === "number" && Number.isFinite(rawTs) ? rawTs : 0;

    if (eventType === "SET_QUOTA") {
      const meta =
        payload[1] && typeof payload[1] === "object" && !Array.isArray(payload[1])
          ? (payload[1] as Record<string, unknown>)
          : {};
      const limit =
        typeof meta.limit === "number" && Number.isFinite(meta.limit) ? meta.limit : null;
      events.push({
        type: "SET_QUOTA",
        key: extractedKey,
        timestamp,
        quota: {
          limit,
          plan: typeof meta.plan === "string" ? meta.plan : undefined,
          note: typeof meta.note === "string" ? meta.note : undefined,
        },
      });
    } else {
      events.push({
        type: "RM_QUOTA",
        key: extractedKey,
        timestamp,
      });
    }
  }

  events.sort((a, b) => a.timestamp - b.timestamp);

  for (const event of events) {
    const normKey = canonicalKey(event.key);
    if (event.type === "SET_QUOTA") {
      activeByCanonicalKey.set(normKey, event.quota ?? { limit: null });
    } else {
      activeByCanonicalKey.delete(normKey);
    }
  }
  console.log(activeByCanonicalKey);
  return activeByCanonicalKey;
}