import { eq } from "drizzle-orm";

import { getDb, schema } from "./db";

/**
 * App URL and trusted-origin resolution (plan v0.4.1).
 *
 * The app is served on every domain of its Vercel project (the production
 * aliases, per-deployment URLs, branch URLs) and optionally on verified
 * custom domains. Auth therefore derives its base URL and trusted origins
 * from the request host instead of a single fixed APP_URL:
 *
 * - the host must pass an allow-list before it is trusted (Vercel hosts,
 *   operator-configured hosts, loopback for dev, or a verified custom
 *   domain from the database), so a request that somehow arrives on an
 *   unrelated host is never turned into a trusted origin;
 * - APP_URL stays as an optional operator override and fallback, e.g. for
 *   non-Vercel deploys or a single canonical custom domain.
 */

/** Lowercase host without a trailing dot; keeps the port. Null when junk. */
export function normalizeAppHost(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const host = raw.trim().toLowerCase().replace(/\.$/, "");
  if (!host || /\s|\.\./.test(host)) return null;
  return host;
}

function hostnameOf(host: string): string {
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    return end === -1 ? host : host.slice(1, end);
  }
  return host.split(":")[0];
}

export function isLoopbackHost(host: string): boolean {
  const name = hostnameOf(host);
  return (
    name === "localhost" ||
    name.endsWith(".localhost") ||
    name === "::1" ||
    name.startsWith("127.")
  );
}

/** Hosts the operator configured through the environment. */
export function configuredAppHosts(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const out = new Set<string>();
  const add = (value: string | undefined) => {
    if (!value) return;
    let host = value.trim();
    if (host.includes("://")) {
      try {
        host = new URL(host).host;
      } catch {
        return;
      }
    }
    host = host.replace(/\/.*$/, "");
    const normalized = normalizeAppHost(host);
    if (normalized) out.add(normalized);
  };
  // APP_URL first: it stays the operator's canonical choice.
  add(env.APP_URL);
  add(env.VERCEL_PROJECT_PRODUCTION_URL);
  add(env.VERCEL_BRANCH_URL);
  add(env.VERCEL_URL);
  return [...out];
}

/** A `*.vercel.app` host. Vercel only routes one of these to the project that owns it. */
export function isVercelAppHost(host: string): boolean {
  return hostnameOf(host).endsWith(".vercel.app");
}

/**
 * The app may be served on this host: its own Vercel domains, a host the
 * operator configured, or loopback in dev. Custom domains are checked
 * separately against the database (`isVerifiedCustomDomain`).
 */
export function isAllowedAppHost(
  host: string | null | undefined,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const normalized = normalizeAppHost(host);
  if (!normalized) return false;
  if (isLoopbackHost(normalized)) return true;
  if (isVercelAppHost(normalized)) return true;
  return configuredAppHosts(env).includes(normalized);
}

/** Allow-list for better-auth's dynamic baseURL resolution. */
export function allowedAuthHosts(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  return [
    "*.vercel.app",
    "localhost",
    "localhost:*",
    "127.0.0.1",
    "127.0.0.1:*",
    ...configuredAppHosts(env),
  ];
}

// --- Verified custom domains (database) ---

const customDomainCache = new Map<string, { trusted: boolean; expires: number }>();
const CUSTOM_DOMAIN_CACHE_MS = 60_000;

/** Verified custom domain from plan v0.3.0. Fails closed on any error. */
export async function isVerifiedCustomDomain(host: string): Promise<boolean> {
  const hostname = hostnameOf(host);
  const cached = customDomainCache.get(hostname);
  if (cached && cached.expires > Date.now()) return cached.trusted;
  let trusted = false;
  try {
    const rows = await getDb()
      .select({ verifiedAt: schema.customDomain.verifiedAt })
      .from(schema.customDomain)
      .where(eq(schema.customDomain.host, hostname))
      .limit(1);
    trusted = Boolean(rows[0]?.verifiedAt);
  } catch {
    trusted = false;
  }
  customDomainCache.set(hostname, {
    trusted,
    expires: Date.now() + CUSTOM_DOMAIN_CACHE_MS,
  });
  return trusted;
}

function originFor(host: string): string[] {
  return isLoopbackHost(host)
    ? [`http://${host}`, `https://${host}`]
    : [`https://${host}`];
}

/**
 * better-auth `trustedOrigins`: trust the request's own host, and only
 * when it is an allowed app host or a verified custom domain. better-auth
 * additionally trusts the origins derived from the dynamic baseURL
 * allow-list itself.
 */
export async function trustedOriginsForRequest(
  request?: Request,
): Promise<string[]> {
  if (!request) return [];
  let rawHost = request.headers.get("host");
  if (!rawHost) {
    try {
      rawHost = new URL(request.url).host;
    } catch {
      return [];
    }
  }
  const host = normalizeAppHost(rawHost);
  if (!host) return [];
  if (isAllowedAppHost(host)) return originFor(host);
  if (await isVerifiedCustomDomain(host)) return originFor(host);
  return [];
}

/**
 * Base URL for absolute links the app renders (guest links, CSV export).
 * Prefers the allow-listed request host; falls back to the operator's
 * configured host, then to "" (relative-looking links, as before).
 */
export async function requestAppUrl(): Promise<string> {
  let rawHost: string | null = null;
  try {
    const { headers } = await import("next/headers");
    rawHost = (await headers()).get("host");
  } catch {
    rawHost = null;
  }
  const host = normalizeAppHost(rawHost);
  if (
    host &&
    (isAllowedAppHost(host) || (await isVerifiedCustomDomain(host)))
  ) {
    return `${isLoopbackHost(host) ? "http" : "https"}://${host}`;
  }
  const configured = configuredAppHosts()[0];
  if (!configured) return "";
  return `${isLoopbackHost(configured) ? "http" : "https"}://${configured}`;
}
