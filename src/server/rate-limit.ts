import { createHmac } from "node:crypto";

import { sql } from "drizzle-orm";

import { getDb } from "./db";

/**
 * Postgres-backed weighted two-window rate limiting (plan v0.2.0, v0.6.0).
 *
 * Keys are HMAC-SHA256 hashes peppered with AUTH_SECRET: raw IPs (or guest
 * codes) are never stored or logged. Each key keeps the hit count of the
 * current window and of the one before it. The estimate is
 * `previous * (1 - elapsed / window) + current`, so a burst that straddles
 * a window boundary can no longer pass 2x the limit. On serverless, all
 * instances share the same Postgres, so the limit is global.
 *
 * If the DB is unreachable the failure mode is chosen per call: "closed"
 * (default) blocks the request, for login, signup, RSVP writes and uploads;
 * "open" allows it, for read-only public views. Either way the error is
 * logged.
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
  /** Seconds to wait before retrying, when blocked. */
  retryAfter: number | null;
  /** True when the limiter itself failed (database error). */
  unavailable?: boolean;
};

export type RateLimitOptions = {
  /** What to do when the database fails. Default "closed" (block). */
  failMode?: "open" | "closed";
};

/** Bucket rows idle longer than this are swept lazily during consume. */
export const SWEEP_AGE_MS = 24 * 60 * 60 * 1000;
const SWEEP_PROBABILITY = 0.01;

type BucketRow = { count: number; prevCount: number; windowStartedAt: number };

/**
 * Weighted hit estimate for a stored bucket at `nowMs`. A bucket whose
 * window has already rolled over is treated as its next window, so this
 * works for rows that were not touched since.
 */
export function weightedCount(
  row: BucketRow,
  windowMs: number,
  nowMs: number,
): number {
  const elapsed = nowMs - row.windowStartedAt;
  if (elapsed >= 2 * windowMs) return 0;
  if (elapsed >= windowMs) {
    return row.count * (1 - (elapsed - windowMs) / windowMs);
  }
  return row.prevCount * (1 - elapsed / windowMs) + row.count;
}

/**
 * Atomically records one hit against `rawKey` and reports whether the
 * weighted estimate is within `max`. The check and the increment are a
 * single upsert, so concurrent requests cannot all pass a stale read.
 */
export async function consumeRateLimit(
  rawKey: string,
  windowSeconds: number,
  max: number,
  nowMs: number = Date.now(),
  options: RateLimitOptions = {},
): Promise<RateLimitResult> {
  const keyHash = hashRateLimitKey(rawKey);
  const windowMs = windowSeconds * 1000;
  try {
    const db = getDb();
    const result = await db.execute(sql`
      INSERT INTO rate_limit_bucket (key_hash, count, prev_count, window_started_at)
      VALUES (${keyHash}, 1, 0, ${nowMs}::bigint)
      ON CONFLICT (key_hash) DO UPDATE SET
        prev_count = CASE
          WHEN ${nowMs}::bigint - rate_limit_bucket.window_started_at >= 2 * ${windowMs}::bigint THEN 0
          WHEN ${nowMs}::bigint - rate_limit_bucket.window_started_at >= ${windowMs}::bigint THEN rate_limit_bucket.count
          ELSE rate_limit_bucket.prev_count
        END,
        count = CASE
          WHEN ${nowMs}::bigint - rate_limit_bucket.window_started_at >= ${windowMs}::bigint THEN 1
          ELSE rate_limit_bucket.count + 1
        END,
        window_started_at = CASE
          WHEN ${nowMs}::bigint - rate_limit_bucket.window_started_at >= ${windowMs}::bigint
          THEN rate_limit_bucket.window_started_at
            + ((${nowMs}::bigint - rate_limit_bucket.window_started_at) / ${windowMs}::bigint) * ${windowMs}::bigint
          ELSE rate_limit_bucket.window_started_at
        END
      RETURNING count, prev_count, window_started_at
    `);
    const raw = result.rows[0] as {
      count: number;
      prev_count: number;
      window_started_at: number | string;
    };
    const row: BucketRow = {
      count: Number(raw.count),
      prevCount: Number(raw.prev_count),
      windowStartedAt: Number(raw.window_started_at),
    };
    if (weightedCount(row, windowMs, nowMs) > max) {
      return {
        allowed: false,
        retryAfter: Math.max(1, Math.ceil((row.windowStartedAt + windowMs - nowMs) / 1000)),
      };
    }
    if (Math.random() < SWEEP_PROBABILITY) {
      await sweepRateLimitBuckets(nowMs);
    }
    return { allowed: true, retryAfter: null };
  } catch (error) {
    return limiterFailure(options.failMode ?? "closed", error);
  }
}

/**
 * Read-only check: is `rawKey` already over `max` in its weighted window?
 * Does not count a hit. Used to block sources that keep failing lookups.
 */
export async function isRateLimited(
  rawKey: string,
  windowSeconds: number,
  max: number,
  nowMs: number = Date.now(),
  options: RateLimitOptions = {},
): Promise<boolean> {
  const windowMs = windowSeconds * 1000;
  try {
    const result = await getDb().execute(sql`
      SELECT count, prev_count, window_started_at FROM rate_limit_bucket
      WHERE key_hash = ${hashRateLimitKey(rawKey)}
    `);
    const raw = result.rows[0] as
      | { count: number; prev_count: number; window_started_at: number | string }
      | undefined;
    if (!raw) return false;
    return (
      weightedCount(
        {
          count: Number(raw.count),
          prevCount: Number(raw.prev_count),
          windowStartedAt: Number(raw.window_started_at),
        },
        windowMs,
        nowMs,
      ) > max
    );
  } catch (error) {
    return !limiterFailure(options.failMode ?? "closed", error).allowed;
  }
}

function limiterFailure(
  failMode: "open" | "closed",
  error: unknown,
): RateLimitResult {
  console.error(`rate limiter unavailable, failing ${failMode}`, error);
  return failMode === "open"
    ? { allowed: true, retryAfter: null, unavailable: true }
    : { allowed: false, retryAfter: 5, unavailable: true };
}

/** Deletes buckets idle longer than `maxAgeMs`. Returns the number removed. */
export async function sweepRateLimitBuckets(
  nowMs: number = Date.now(),
  maxAgeMs: number = SWEEP_AGE_MS,
): Promise<number> {
  const result = await getDb().execute(sql`
    DELETE FROM rate_limit_bucket WHERE window_started_at < ${nowMs - maxAgeMs}::bigint
  `);
  return result.rowCount ?? 0;
}

/** Better Auth custom rate-limit storage: same buckets, same hashing. */
export const authRateLimitStorage = {
  consume: (key: string, rule: { window: number; max: number }) =>
    consumeRateLimit(`auth:${key}`, rule.window, rule.max),
};

/**
 * Extracts the client IP for hashing. Never stored raw. Platform-set
 * headers win: on Vercel the edge sets x-vercel-forwarded-for and
 * x-real-ip itself, so a client cannot choose them. A client-supplied
 * x-forwarded-for is only the last resort.
 */
export function clientIpFromHeaders(get: (name: string) => string | null): string {
  const platform = get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (platform) return platform;
  const real = get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}
