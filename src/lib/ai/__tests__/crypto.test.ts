import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "@/lib/ai/crypto";

const SECRET = "unit-test-master-secret-at-least-32-chars-long";
const OTHER_SECRET = "different-master-secret-at-least-32-chars-long";

describe("AI BYOK crypto", () => {
  it("encrypts and decrypts secrets round-trip with unique random IVs", () => {
    const plaintext = "sk-test-api-key-1234567890";
    const first = encryptSecret(plaintext, SECRET);
    const second = encryptSecret(plaintext, SECRET);

    expect(first).not.toBe(plaintext);
    expect(first).not.toBe(second);
    expect(first.startsWith("v1:")).toBe(true);
    expect(decryptSecret(first, SECRET)).toBe(plaintext);
    expect(decryptSecret(second, SECRET)).toBe(plaintext);
  });

  it("rejects wrong secret, tampered payload, tampered tag, and malformed strings", () => {
    const encrypted = encryptSecret("sk-secret-value-xyz", SECRET);
    const [prefix, iv, tag, body] = encrypted.split(":");

    expect(() => decryptSecret(encrypted, OTHER_SECRET)).toThrow();
    expect(() => decryptSecret(`${prefix}:${iv}:${tag}:AAAA`, SECRET)).toThrow();

    const flippedTag = Buffer.from(tag, "base64url");
    flippedTag[0] ^= 0xff;
    expect(() =>
      decryptSecret(
        `${prefix}:${iv}:${flippedTag.toString("base64url")}:${body}`,
        SECRET
      )
    ).toThrow();

    expect(() => decryptSecret("not-a-valid-secret", SECRET)).toThrow();
    expect(() => decryptSecret("v2:aa:bb:cc", SECRET)).toThrow();
  });
});
