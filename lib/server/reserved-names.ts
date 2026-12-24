import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const USERNAME_REGEX = /^[a-z0-9._-]+$/;

export function getReservedNamesFilePath(): string {
  const filePath = process.env.RESERVED_NAMES_LIST_FILE_PATH?.trim();
  if (!filePath) {
    throw new Error("RESERVED_NAMES_LIST_FILE_PATH is not configured.");
  }
  return filePath;
}

export function normalizeReservedUsername(raw: string): string {
  const value = raw.trim().toLowerCase().replace(/@.*$/, "");
  if (!value || !USERNAME_REGEX.test(value)) {
    throw new Error("Invalid username. Use lowercase letters, numbers, '.', '_' or '-'.");
  }
  return value;
}

export async function readReservedNamesFile(): Promise<{
  filePath: string;
  rawLines: string[];
  usernames: string[];
}> {
  const filePath = getReservedNamesFilePath();
  let content = "";

  try {
    content = await readFile(filePath, "utf8");
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      return { filePath, rawLines: [], usernames: [] };
    }
    throw err;
  }

  const normalized = content.replace(/\r\n/g, "\n");
  const rawLines = normalized === "" ? [] : normalized.split("\n");
  const usernames: string[] = [];

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    usernames.push(trimmed.toLowerCase());
  }

  return { filePath, rawLines, usernames };
}

export async function addReservedUsername(rawUsername: string): Promise<string[]> {
  const username = normalizeReservedUsername(rawUsername);
  const { filePath, rawLines, usernames } = await readReservedNamesFile();

  if (usernames.includes(username)) {
    throw new Error(`"${username}" is already in the reserved list.`);
  }

  const nextLines = [...rawLines];
  if (nextLines.length > 0 && nextLines[nextLines.length - 1].trim() !== "") {
    // Garde les lignes existantes intactes
  }
  nextLines.push(username);

  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${nextLines.join("\n")}\n`, "utf8");

  return (await readReservedNamesFile()).usernames;
}

export async function removeReservedUsername(rawUsername: string): Promise<string[]> {
  const username = normalizeReservedUsername(rawUsername);
  const { filePath, rawLines, usernames } = await readReservedNamesFile();

  if (!usernames.includes(username)) {
    throw new Error(`"${username}" was not found in the reserved list.`);
  }

  const filteredLines = rawLines.filter((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return true;
    return trimmed.toLowerCase() !== username;
  });

  await mkdir(path.dirname(filePath), { recursive: true });
  const output = filteredLines.length > 0 ? `${filteredLines.join("\n")}\n` : "";
  await writeFile(filePath, output, "utf8");

  return (await readReservedNamesFile()).usernames;
}