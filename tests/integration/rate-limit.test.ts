import { describe, expect, it } from "vitest";

import { consumeRateLimit } from "@/server/rate-limit";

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
    const nextWindow = await consumeRateLimit(key, 60, 1, t0 + 61_000);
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
