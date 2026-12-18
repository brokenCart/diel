import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const PREFIX = "v1";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const HKDF_SALT = "diel-ai-byok-v1";
const HKDF_INFO = "aes-256-gcm";

const PLACEHOLDER_SECRETS = new Set([
  "replace-with-a-secure-random-32-char-secret",
  "diel-dev-placeholder-secret-change-before-production-32ch",
]);

function resolveMasterSecret(secretOverride?: string): string | null {
  const raw =
    secretOverride?.trim() ||
    process.env.AI_KEY_ENCRYPTION_SECRET?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    "";
  if (!raw || PLACEHOLDER_SECRETS.has(raw)) {
    return null;
  }
  return raw;
}

function deriveKey(secretOverride?: string): Buffer {
  const secret = resolveMasterSecret(secretOverride);
  if (!secret) {
    throw new Error(
      "AI key encryption is not configured. Set AI_KEY_ENCRYPTION_SECRET or BETTER_AUTH_SECRET."
    );
  }
  return Buffer.from(
    hkdfSync("sha256", secret, HKDF_SALT, HKDF_INFO, 32)
  );
}

export function isByokEncryptionConfigured(): boolean {
  return resolveMasterSecret() !== null;
}

export function encryptSecret(plaintext: string, secretOverride?: string): string {
  const key = deriveKey(secretOverride);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    PREFIX,
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(":");
}

export function decryptSecret(ciphertext: string, secretOverride?: string): string {
  const parts = ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== PREFIX) {
    throw new Error("Invalid encrypted secret format");
  }
  const iv = Buffer.from(parts[1], "base64url");
  const tag = Buffer.from(parts[2], "base64url");
  const encrypted = Buffer.from(parts[3], "base64url");

  if (iv.length !== IV_LENGTH || tag.length !== TAG_LENGTH || encrypted.length === 0) {
    throw new Error("Invalid encrypted secret payload");
  }

  const key = deriveKey(secretOverride);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}
