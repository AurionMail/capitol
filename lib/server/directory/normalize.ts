import "server-only";

export function normalizeKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en-US");
  return normalized.length > 0 ? normalized : null;
}

export function canonicalCryptoKey(key: string): string {
  return key.trim().replaceAll("-", "+").replaceAll("_", "/");
}

export function extractCryptPadPublicKey(rawTarget: unknown): string | null {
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