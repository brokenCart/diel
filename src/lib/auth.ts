import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import * as authSchema from "@/db/schema/auth";

export interface EnabledOAuthProviders {
  google: boolean;
  github: boolean;
}

export function getEnabledOAuthProviders(): EnabledOAuthProviders {
  return {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    github: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
  };
}

function buildSocialProviders() {
  const providers: Record<string, { clientId: string; clientSecret: string }> = {};

  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    providers.google = {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    };
  }

  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    providers.github = {
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    };
  }

  return providers;
}

const authBaseUrl =
  process.env.BETTER_AUTH_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:3000";

function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "[::1]"
  );
}

function isPrivateLanHost(hostname: string): boolean {
  if (isLoopbackHost(hostname)) return true;
  const lower = hostname.toLowerCase();
  if (lower.endsWith(".local")) return true;

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (!ipv4Match) return false;
  const octets = ipv4Match.slice(1).map(Number);
  if (octets.some((n) => n < 0 || n > 255)) return false;

  const [a, b] = octets;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

function buildTrustedOrigins(request?: Request): string[] {
  const configured = (process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const origins = [authBaseUrl, ...configured];

  try {
    const baseHostname = new URL(authBaseUrl).hostname;
    if (!isLoopbackHost(baseHostname)) {
      return origins;
    }

    const originHeader = request?.headers.get("origin");
    const hostHeader = request?.headers.get("host");
    if (!originHeader || !hostHeader) {
      return origins;
    }

    const originUrl = new URL(originHeader);
    if (
      originUrl.protocol === "http:" &&
      originUrl.host.toLowerCase() === hostHeader.toLowerCase() &&
      isPrivateLanHost(originUrl.hostname)
    ) {
      origins.push(originUrl.origin);
    }
  } catch {
    // Ignore malformed origin or URL headers.
  }

  return origins;
}

export const auth = betterAuth({
  appName: "Diel",
  baseURL: authBaseUrl,
  trustedOrigins: buildTrustedOrigins,
  secret:
    process.env.BETTER_AUTH_SECRET ||
    "diel-dev-placeholder-secret-change-before-production-32ch",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: authSchema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  socialProviders: buildSocialProviders(),
});
