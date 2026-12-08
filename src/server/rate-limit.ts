import { createHmac } from "node:crypto";

import { sql } from "drizzle-orm";

import { getDb } from "./db";

/**
 * Postgres-backed fixed-window rate limiting (plan v0.2.0).
 *
 * Keys are HMAC-SHA256 hashes peppered with AUTH_SECRET: raw IPs (or guest
 * codes) are never stored or logged. The window is coarse and fixed: the
 * count resets when the window rolls over, so a burst straddling two
 * windows can pass up to ~2x the limit. On serverless, all instances share
 * the same Postgres, so the limit is global and consistent, at the cost of
 * one DB round trip per checked request. If the DB is unreachable the
 * limiter fails open (the request is allowed) so a rate-limit outage can
 * never take the site down.
 */

function pepper(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return secret;
}

/** Hashes a raw rate-limit key (IP, guest code, ...) with the AUTH_SECRET pepper. */
export function hashRateLimitKey(rawKey: string): string {
  return createHmac("sha256", pepper()).update(rawKey).digest("hex");
}

export type RateLimitResult = {
  allowed: boolean;
  /** Seconds until the current window rolls over, when blocked. */
  retryAfter: number | null;
};

/** Bucket rows idle longer than this are swept lazily during consume. */
const SWEEP_AGE_MS = 24 * 60 * 60 * 1000;
const SWEEP_PROBABILITY = 0.01;

/**
 * Atomically records one hit against `rawKey` in the current fixed window
 * and reports whether it is within `max`. The check and the increment are a
 * single upsert, so concurrent requests cannot all pass a stale read.
 */
export async function consumeRateLimit(
  rawKey: string,
  windowSeconds: number,
  max: number,
  nowMs: number = Date.now(),
): Promise<RateLimitResult> {
  const keyHash = hashRateLimitKey(rawKey);
  const windowMs = windowSeconds * 1000;
  try {
    const db = getDb();
    const result = await db.execute(sql`
      INSERT INTO rate_limit_bucket (key_hash, count, window_started_at)
      VALUES (${keyHash}, 1, ${nowMs})
      ON CONFLICT (key_hash) DO UPDATE SET
        count = CASE
          WHEN ${nowMs} - rate_limit_bucket.window_started_at >= ${windowMs}
          THEN 1
          ELSE rate_limit_bucket.count + 1
        END,
        window_started_at = CASE
          WHEN ${nowMs} - rate_limit_bucket.window_started_at >= ${windowMs}
          THEN ${nowMs}
          ELSE rate_limit_bucket.window_started_at
        END
      RETURNING count, window_started_at
    `);
    const row = result.rows[0] as { count: number; window_started_at: number | string };
    const count = Number(row.count);
    const windowStartedAt = Number(row.window_started_at);
    if (count > max) {
      return {
        allowed: false,
        retryAfter: Math.max(1, Math.ceil((windowStartedAt + windowMs - nowMs) / 1000)),
      };
    }
    if (Math.random() < SWEEP_PROBABILITY) {
      await db.execute(sql`
        DELETE FROM rate_limit_bucket WHERE window_started_at < ${nowMs - SWEEP_AGE_MS}
      `);
    }
    return { allowed: true, retryAfter: null };
  } catch (error) {
    // Fail open: a limiter outage must not take the site down.
    console.error("rate limiter unavailable, allowing request", error);
    return { allowed: true, retryAfter: null };
  }
}

/** Better Auth custom rate-limit storage: same buckets, same hashing. */
export const authRateLimitStorage = {
  consume: (key: string, rule: { window: number; max: number }) =>
    consumeRateLimit(`auth:${key}`, rule.window, rule.max),
};

/** Extracts the client IP from a proxy header chain for hashing. Never stored raw. */
export function clientIpFromHeaders(get: (name: string) => string | null): string {
  const forwarded = get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return get("x-real-ip")?.trim() ?? "unknown";
}
