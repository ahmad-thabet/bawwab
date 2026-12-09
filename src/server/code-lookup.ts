import { consumeRateLimit, isRateLimited } from "./rate-limit";

/**
 * Failed guest-code lookups per source (plan v0.6.0). Unknown, revoked and
 * unpublished codes all end in the same 404; this counts those misses per
 * hashed IP so someone walking the code space gets blocked. Keys are
 * hashed inside the rate limiter, never stored raw.
 */
export const MISS_WINDOW_SECONDS = 60;
export const MISS_MAX = 30;

const missKey = (ip: string) => `g404:${ip}`;

export async function recordCodeMiss(ip: string): Promise<void> {
  await consumeRateLimit(missKey(ip), MISS_WINDOW_SECONDS, MISS_MAX, Date.now(), {
    failMode: "open",
  });
}

export async function isLookupBlocked(ip: string): Promise<boolean> {
  return isRateLimited(missKey(ip), MISS_WINDOW_SECONDS, MISS_MAX, Date.now(), {
    failMode: "open",
  });
}
