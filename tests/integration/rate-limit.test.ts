import { describe, expect, it } from "vitest";

import { getDb } from "@/server/db";
import {
  consumeRateLimit,
  isRateLimited,
  sweepRateLimitBuckets,
} from "@/server/rate-limit";

process.env.AUTH_SECRET ??= "test-secret";

describe("consumeRateLimit", () => {
  it("allows up to max requests in a window and blocks the next (the 101st in a minute returns 429)", async () => {
    const key = `test:101:${Date.now()}`;
    for (let i = 0; i < 100; i += 1) {
      const result = await consumeRateLimit(key, 60, 100);
      expect(result.allowed).toBe(true);
    }
    const blocked = await consumeRateLimit(key, 60, 100);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect(blocked.retryAfter).toBeLessThanOrEqual(60);
  });

  it("resets the count when the window rolls over", async () => {
    const key = `test:reset:${Date.now()}`;
    const t0 = Date.now();
    const first = await consumeRateLimit(key, 60, 1, t0);
    expect(first.allowed).toBe(true);
    const blocked = await consumeRateLimit(key, 60, 1, t0 + 1000);
    expect(blocked.allowed).toBe(false);
    const nextWindow = await consumeRateLimit(key, 60, 1, t0 + 121_000);
    expect(nextWindow.allowed).toBe(true);
  });

  it("tracks keys independently", async () => {
    const stamp = Date.now();
    const keyA = `test:independent:a:${stamp}`;
    const keyB = `test:independent:b:${stamp}`;
    await consumeRateLimit(keyA, 60, 1);
    const blockedA = await consumeRateLimit(keyA, 60, 1);
    const allowedB = await consumeRateLimit(keyB, 60, 1);
    expect(blockedA.allowed).toBe(false);
    expect(allowedB.allowed).toBe(true);
  });
});

describe("weighted window", () => {
  it("does not allow a 2x burst across a window boundary", async () => {
    const key = `test:burst:${Date.now()}`;
    const t0 = 1_800_000_000_000;
    let allowed = 0;
    if ((await consumeRateLimit(key, 60, 10, t0)).allowed) allowed += 1;
    for (let i = 0; i < 9; i += 1) {
      if ((await consumeRateLimit(key, 60, 10, t0 + 59_000)).allowed) allowed += 1;
    }
    for (let i = 0; i < 10; i += 1) {
      if ((await consumeRateLimit(key, 60, 10, t0 + 61_000)).allowed) allowed += 1;
    }
    expect(allowed).toBeLessThanOrEqual(11);
  });

  it("isRateLimited reads without counting a hit", async () => {
    const key = `test:peek:${Date.now()}`;
    const t0 = Date.now();
    expect(await isRateLimited(key, 60, 1, t0)).toBe(false);
    await consumeRateLimit(key, 60, 1, t0);
    await consumeRateLimit(key, 60, 1, t0);
    expect(await isRateLimited(key, 60, 1, t0)).toBe(true);
    expect(await isRateLimited(key, 60, 1, t0)).toBe(true);
  });

  it("sweeps old buckets and keeps recent ones", async () => {
    const stamp = Date.now();
    const old = `test:sweep:old:${stamp}`;
    const fresh = `test:sweep:fresh:${stamp}`;
    await consumeRateLimit(old, 60, 5, stamp - 3 * 86_400_000);
    await consumeRateLimit(fresh, 60, 5, stamp);
    const removed = await sweepRateLimitBuckets(stamp);
    expect(removed).toBeGreaterThanOrEqual(1);
    expect(await isRateLimited(fresh, 60, 0, stamp)).toBe(true);
  });
});

describe("limiter failure modes", () => {
  it("fails closed by default and open when asked, when the database throws", async () => {
    const db = getDb();
    const original = db.execute.bind(db);
    (db as unknown as { execute: unknown }).execute = () => {
      throw new Error("simulated outage");
    };
    try {
      const closed = await consumeRateLimit("test:fail:closed", 60, 5);
      expect(closed.allowed).toBe(false);
      expect(closed.unavailable).toBe(true);
      const open = await consumeRateLimit("test:fail:open", 60, 5, Date.now(), {
        failMode: "open",
      });
      expect(open.allowed).toBe(true);
      expect(open.unavailable).toBe(true);
    } finally {
      (db as unknown as { execute: unknown }).execute = original;
    }
  });
});
