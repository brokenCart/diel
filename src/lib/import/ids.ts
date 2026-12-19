import type { ImportRecord } from "./types";

/** 53-bit string hash (cyrb53). Enough to tell rows apart, not for security. */
export function hashText(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export const MAX_EXTERNAL_ID_LENGTH = 200;

/** Keeps an external ID within the database limit while preserving uniqueness deterministically. */
export function clampExternalId(id: string, maxLength = MAX_EXTERNAL_ID_LENGTH): string {
  if (id.length <= maxLength) return id;
  const suffix = `:${hashText(id)}`;
  return `${id.slice(0, Math.max(0, maxLength - suffix.length))}${suffix}`;
}

/** Numbers repeats, so two equal drinks at the same minute both import. */
export function numberRepeats(records: ImportRecord[]): ImportRecord[] {
  const seen = new Map<string, number>();
  return records.map((record) => {
    const baseId = clampExternalId(record.externalId);
    const key = `${record.domain}|${baseId}`;
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count === 1) {
      return baseId === record.externalId ? record : { ...record, externalId: baseId };
    }
    const suffix = `:${count}`;
    const prefix =
      baseId.length + suffix.length <= MAX_EXTERNAL_ID_LENGTH
        ? baseId
        : clampExternalId(baseId, MAX_EXTERNAL_ID_LENGTH - suffix.length);
    return { ...record, externalId: `${prefix}${suffix}` };
  });
}
