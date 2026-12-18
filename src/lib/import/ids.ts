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

/** Numbers repeats, so two equal drinks at the same minute both import. */
export function numberRepeats(records: ImportRecord[]): ImportRecord[] {
  const seen = new Map<string, number>();
  return records.map((record) => {
    const key = `${record.domain}|${record.externalId}`;
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    return count === 1 ? record : { ...record, externalId: `${record.externalId}:${count}` };
  });
}
