import "server-only";

import { readFile } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import { ServiceError } from "@/lib/server/errors";
import type {
  CoreApiUserData,
  CryptPadQuotaInfo,
  CryptPadUserData,
  DirectoryEnricher,
} from "../types";
import { canonicalCryptoKey, extractCryptPadPublicKey } from "../normalize";
import { CORE_API_USERS_SHARED_KEY } from "./core-api.enricher";

function getCryptPadConfig() {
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

  return { domain: domain.toLocaleLowerCase("en-US"), decreeFilePath };
}

function hasCryptPadAccount(user: CoreApiUserData): boolean {
  return Boolean(user.cpSsoSeed?.trim() && user.cpPublicKey?.trim());
}

function formatPublicKey(localPart: string, domain: string, edPublic: string): string {
  return `[${localPart}@${domain}/${edPublic}]`;
}

async function readActiveCustomQuotas(
  decreeFilePath: string | null,
): Promise<Map<string, CryptPadQuotaInfo>> {
  const active = new Map<string, CryptPadQuotaInfo>();
  if (!decreeFilePath) return active;

  let rawContent: string;
  try {
    rawContent = await readFile(decreeFilePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return active;
    throw error;
  }

  const events: Array<{
    type: "SET_QUOTA" | "RM_QUOTA";
    key: string;
    timestamp: number;
    quota?: CryptPadQuotaInfo;
  }> = [];

  for (const line of rawContent.split(/\r?\n/)) {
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

    const extractedKey = extractCryptPadPublicKey(payload[0]);
    if (!extractedKey) continue;

    const timestamp = typeof rawTs === "number" && Number.isFinite(rawTs) ? rawTs : 0;

    if (eventType === "SET_QUOTA") {
      const meta =
        payload[1] && typeof payload[1] === "object" && !Array.isArray(payload[1])
          ? (payload[1] as Record<string, unknown>)
          : {};
      events.push({
        type: "SET_QUOTA",
        key: extractedKey,
        timestamp,
        quota: {
          limit: typeof meta.limit === "number" && Number.isFinite(meta.limit) ? meta.limit : null,
          plan: typeof meta.plan === "string" ? meta.plan : undefined,
          note: typeof meta.note === "string" ? meta.note : undefined,
        },
      });
    } else {
      events.push({ type: "RM_QUOTA", key: extractedKey, timestamp });
    }
  }

  events.sort((a, b) => a.timestamp - b.timestamp);

  for (const event of events) {
    const norm = canonicalCryptoKey(event.key);
    if (event.type === "SET_QUOTA") {
      active.set(norm, event.quota ?? { limit: null });
    } else {
      active.delete(norm);
    }
  }

  return active;
}

export const cryptPadEnricher: DirectoryEnricher<CoreApiUserData> = {
  serviceName: "cryptpad",
  policy: {
    pivots: [{ kind: "username", strictUnique: true }],
    includeOrphans: false,
  },

  async load(ctx) {
    const { domain, decreeFilePath } = getCryptPadConfig();
    const quotas = await readActiveCustomQuotas(decreeFilePath);
    ctx.shared.set("cryptpad.domain", domain);
    ctx.shared.set("cryptpad.quotas", quotas);

    const rawUsers =
      (ctx.shared.get(CORE_API_USERS_SHARED_KEY) as CoreApiUserData[] | undefined) ?? [];
    const activeAccounts = rawUsers.filter(hasCryptPadAccount);

    return {
      items: activeAccounts,
      extractPivot: (item, kind) => (kind === "username" ? item.username : null),
      meta: { accountCount: activeAccounts.length },
    };
  },

  apply(user, matched, ctx) {
    if (!matched || !matched.cpPublicKey) return user;

    const domain = (ctx.shared.get("cryptpad.domain") as string) ?? "";
    const quotas =
      (ctx.shared.get("cryptpad.quotas") as Map<string, CryptPadQuotaInfo> | undefined) ??
      new Map();

    const pubKey = matched.cpPublicKey.trim();
    const quota = quotas.get(canonicalCryptoKey(pubKey)) ?? null;

    const cryptpadData: CryptPadUserData = {
      copyValue: formatPublicKey(user.username, domain, pubKey),
      state: matched.state,
      hasCustomQuota: Boolean(quota),
      quota,
    };

    return {
      ...user,
      state: matched.state,
      sources: {
        ...user.sources,
        cryptpad: cryptpadData,
      },
    };
  },
};