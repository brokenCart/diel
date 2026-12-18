import { createHash, createHmac, randomUUID } from "node:crypto";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export type SupportedImageMime = "image/jpeg" | "image/png" | "image/webp";

const MIME_TO_EXT: Record<SupportedImageMime, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface ParsedImageData {
  mimeType: SupportedImageMime;
  ext: "jpg" | "png" | "webp";
  bytes: Buffer;
}

export class InvalidImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidImageError";
  }
}

export function isObjectStorageConfigured(): boolean {
  return Boolean(
    process.env.S3_ENDPOINT?.trim() &&
      process.env.S3_BUCKET?.trim() &&
      process.env.S3_ACCESS_KEY_ID?.trim() &&
      process.env.S3_SECRET_ACCESS_KEY?.trim() &&
      process.env.S3_PUBLIC_URL?.trim()
  );
}

function matchesMagicBytes(mimeType: SupportedImageMime, bytes: Buffer): boolean {
  if (mimeType === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }
  if (mimeType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  return (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

export function parseImageDataUrl(dataUrl: string): ParsedImageData {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) {
    throw new InvalidImageError("Image must be a base64 JPEG, PNG, or WebP data URL");
  }

  const mimeType = match[1] as SupportedImageMime;
  const cleanBase64 = match[2].replace(/\s+/g, "");
  const bytes = Buffer.from(cleanBase64, "base64");

  if (bytes.length === 0) {
    throw new InvalidImageError("Image data is empty");
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new InvalidImageError("Image must be 4 MB or smaller");
  }
  if (!matchesMagicBytes(mimeType, bytes)) {
    throw new InvalidImageError("Image content does not match its declared format");
  }

  return {
    mimeType,
    ext: MIME_TO_EXT[mimeType],
    bytes,
  };
}

function sha256Hex(value: string | Buffer): string {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key: string | Buffer, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function encodeRfc3986(segment: string): string {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function canonicalUri(pathname: string): string {
  return pathname
    .split("/")
    .map((segment) => encodeRfc3986(segment))
    .join("/");
}

export function buildSigV4Headers(params: {
  method: "PUT" | "GET" | "DELETE";
  url: URL;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  contentType: string;
  payloadHash: string;
  cacheControl?: string;
  now?: Date;
}): Record<string, string> {
  const now = params.now ?? new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const service = "s3";

  const headersToSign: Record<string, string> = {
    "content-type": params.contentType,
    host: params.url.host,
    "x-amz-content-sha256": params.payloadHash,
    "x-amz-date": amzDate,
  };
  if (params.cacheControl) {
    headersToSign["cache-control"] = params.cacheControl;
  }

  const sortedKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedKeys
    .map((key) => `${key}:${headersToSign[key].trim()}\n`)
    .join("");
  const signedHeaders = sortedKeys.join(";");

  const canonicalRequest = [
    params.method,
    canonicalUri(params.url.pathname),
    "",
    canonicalHeaders,
    signedHeaders,
    params.payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${params.region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, params.region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning)
    .update(stringToSign, "utf8")
    .digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const result: Record<string, string> = {
    "Content-Type": params.contentType,
    "x-amz-content-sha256": params.payloadHash,
    "x-amz-date": amzDate,
    Authorization: authorization,
  };
  if (params.cacheControl) {
    result["Cache-Control"] = params.cacheControl;
  }
  return result;
}

export async function uploadMealPhoto(params: {
  userId: string;
  mimeType: SupportedImageMime;
  ext: "jpg" | "png" | "webp";
  bytes: Buffer;
}): Promise<string> {
  const endpoint = process.env.S3_ENDPOINT?.trim() ?? "";
  const region = process.env.S3_REGION?.trim() || "auto";
  const bucket = process.env.S3_BUCKET?.trim() ?? "";
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim() ?? "";
  const publicUrl = process.env.S3_PUBLIC_URL?.trim() ?? "";

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicUrl) {
    throw new Error("Object storage is not configured");
  }

  const key = `meals/${params.userId}/${randomUUID()}.${params.ext}`;
  const uploadUrl = new URL(`${endpoint.replace(/\/$/, "")}/${bucket}/${key}`);
  const cacheControl = "public, max-age=31536000, immutable";
  const headers = buildSigV4Headers({
    method: "PUT",
    url: uploadUrl,
    region,
    accessKeyId,
    secretAccessKey,
    contentType: params.mimeType,
    payloadHash: sha256Hex(params.bytes),
    cacheControl,
  });

  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers,
    body: new Uint8Array(params.bytes),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Meal photo upload failed with HTTP ${response.status}`);
  }

  return `${publicUrl.replace(/\/$/, "")}/${key}`;
}
