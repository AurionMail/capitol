import { constants } from "node:fs";
import { open, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { StalwartUser } from "@/lib/server/stalwart";

export type CryptPadUserRecord = {
  username: string;
  edPublic: string;
};

export type CryptPadMembership = {
  copyValue: string;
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

const USERNAME_PATTERN = /^[^@/\u0000-\u001f\u007f]{1,128}$/u;
const PUBLIC_KEY_PATTERN = /^[A-Za-z0-9+/_=-]{16,256}$/;
const MAX_RECORD_BYTES = 16 * 1024;

export function normalizeCryptPadUsername(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en-US");
}

export function parseCryptPadUserRecord(
  value: unknown,
): CryptPadUserRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const { name, edPublic } = value as Record<string, unknown>;
  if (
    typeof name !== "string" ||
    !USERNAME_PATTERN.test(name.trim()) ||
    typeof edPublic !== "string" ||
    !PUBLIC_KEY_PATTERN.test(edPublic.trim())
  ) {
    return null;
  }

  return { username: name.trim(), edPublic: edPublic.trim() };
}

export function formatCryptPadPublicKey(
  username: string,
  domain: string,
  edPublic: string,
): string {
  return `[${username}@${domain}/${edPublic}]`;
}

async function readRecord(path: string): Promise<CryptPadUserRecord | null> {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stats = await file.stat();
    if (!stats.isFile() || stats.size > MAX_RECORD_BYTES) return null;
    const content = await file.readFile("utf8");
    try {
      return parseCryptPadUserRecord(JSON.parse(content) as unknown);
    } catch {
      return null;
    }
  } finally {
    await file.close();
  }
}

export async function scanCryptPadUserDirectory(usersDirectory: string): Promise<{
  users: CryptPadUserRecord[];
  invalidRecords: number;
  unreadableRecords: number;
  duplicateUsers: number;
}> {
  const shards = await readdir(usersDirectory, { withFileTypes: true });
  const usersByName = new Map<string, CryptPadUserRecord>();
  const duplicateNames = new Set<string>();
  let invalidRecords = 0;
  let unreadableRecords = 0;

  for (const shard of shards) {
    if (!shard.isDirectory()) continue;
    let files;
    try {
      files = await readdir(join(usersDirectory, shard.name), {
        withFileTypes: true,
      });
    } catch {
      unreadableRecords += 1;
      continue;
    }

    for (const entry of files) {
      if (!entry.isFile()) continue;
      let user: CryptPadUserRecord | null;
      try {
        user = await readRecord(join(usersDirectory, shard.name, entry.name));
      } catch {
        unreadableRecords += 1;
        continue;
      }

      if (!user) {
        invalidRecords += 1;
        continue;
      }

      const normalizedName = normalizeCryptPadUsername(user.username);
      if (usersByName.has(normalizedName)) {
        duplicateNames.add(normalizedName);
        continue;
      }
      usersByName.set(normalizedName, user);
    }
  }

  for (const duplicateName of duplicateNames) {
    usersByName.delete(duplicateName);
  }

  return {
    users: [...usersByName.values()].sort((left, right) =>
      left.username.localeCompare(right.username),
    ),
    invalidRecords,
    unreadableRecords,
    duplicateUsers: duplicateNames.size,
  };
}

export function mergeCryptPadUsers(
  directoryUsers: DirectoryUserForCryptPad[],
  cryptPadUsers: CryptPadUserRecord[],
  domain: string,
): MergedDirectoryUser[] {
  const rows: MergedDirectoryUser[] = directoryUsers.map((user) => ({
    ...user,
    cryptpad: null,
  }));
  const cryptPadNameCounts = new Map<string, number>();
  for (const cryptPadUser of cryptPadUsers) {
    const normalized = normalizeCryptPadUsername(cryptPadUser.username);
    cryptPadNameCounts.set(
      normalized,
      (cryptPadNameCounts.get(normalized) ?? 0) + 1,
    );
  }

  const linkedRows = new Set<number>();
  const unmatchedUsers: CryptPadUserRecord[] = [];
  for (const cryptPadUser of cryptPadUsers) {
    const normalized = normalizeCryptPadUsername(cryptPadUser.username);
    const candidates = rows
      .map((row, index) => ({ row, index }))
      .filter(({ row, index }) => {
        if (linkedRows.has(index)) return false;
        const rowUsernames = [row.username, row.stalwart?.username].filter(
          (username): username is string => typeof username === "string",
        );
        return rowUsernames.some(
          (username) => normalizeCryptPadUsername(username) === normalized,
        );
      });

    if (cryptPadNameCounts.get(normalized) === 1 && candidates.length === 1) {
      const { row, index } = candidates[0];
      row.cryptpad = {
        copyValue: formatCryptPadPublicKey(
          cryptPadUser.username,
          domain,
          cryptPadUser.edPublic,
        ),
      };
      linkedRows.add(index);
    } else {
      unmatchedUsers.push(cryptPadUser);
    }
  }

  const unmatchedNameIndexes = new Map<string, number>();
  for (const cryptPadUser of unmatchedUsers) {
    const normalized = normalizeCryptPadUsername(cryptPadUser.username);
    const duplicateIndex = unmatchedNameIndexes.get(normalized) ?? 0;
    unmatchedNameIndexes.set(normalized, duplicateIndex + 1);
    rows.push({
      key: `cryptpad:${normalized}:${duplicateIndex}`,
      username: cryptPadUser.username,
      displayName: cryptPadUser.username,
      email: null,
      inLdap: false,
      stalwart: null,
      cryptpad: {
        copyValue: formatCryptPadPublicKey(
          cryptPadUser.username,
          domain,
          cryptPadUser.edPublic,
        ),
      },
      createdAt: null,
    });
  }

  return rows.sort((left, right) =>
    left.displayName.localeCompare(right.displayName),
  );
}
