import { describe, expect, it } from "vitest";
import { buildSigV4Headers, parseImageDataUrl } from "@/lib/storage";

function toDataUrl(mime: string, bytes: Buffer): string {
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

describe("meal photo storage helpers", () => {
  it("accepts valid JPEG, PNG, and WebP data URLs with matching magic bytes", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const webp = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);

    expect(parseImageDataUrl(toDataUrl("image/jpeg", jpeg)).ext).toBe("jpg");
    expect(parseImageDataUrl(toDataUrl("image/png", png)).ext).toBe("png");
    expect(parseImageDataUrl(toDataUrl("image/webp", webp)).ext).toBe("webp");
  });

  it("rejects unsupported MIME types, spoofed bytes, and oversized images", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(() => parseImageDataUrl(toDataUrl("image/gif", png))).toThrow();
    expect(() => parseImageDataUrl(toDataUrl("image/jpeg", png))).toThrow(
      "does not match"
    );

    const oversized = Buffer.alloc(4 * 1024 * 1024 + 1);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    expect(() => parseImageDataUrl(toDataUrl("image/jpeg", oversized))).toThrow(
      "4 MB"
    );
  });

  it("produces deterministic AWS SigV4 headers", () => {
    const fixedDate = new Date("2026-12-18T12:00:00.000Z");
    const params = {
      method: "PUT" as const,
      url: new URL("https://example.r2.cloudflarestorage.com/diel/meals/u1/a.jpg"),
      region: "auto",
      accessKeyId: "AKIAEXAMPLE",
      secretAccessKey: "SECRETEXAMPLE",
      contentType: "image/jpeg",
      payloadHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      cacheControl: "public, max-age=31536000, immutable",
      now: fixedDate,
    };

    const first = buildSigV4Headers(params);
    const second = buildSigV4Headers(params);

    expect(first).toEqual(second);
    expect(first["x-amz-date"]).toBe("20261218T120000Z");
    expect(first.Authorization).toContain(
      "Credential=AKIAEXAMPLE/20261218/auto/s3/aws4_request"
    );
    expect(first.Authorization).toContain(
      "SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date"
    );
  });
});
