import { describe, expect, it } from "vitest";

import { clientIpFromHeaders, hashRateLimitKey, weightedCount } from "@/server/rate-limit";

process.env.AUTH_SECRET ??= "test-secret";

describe("hashRateLimitKey", () => {
  it("is stable for the same input", () => {
    expect(hashRateLimitKey("public:g:192.0.2.1")).toBe(
      hashRateLimitKey("public:g:192.0.2.1"),
    );
  });

  it("differs across inputs", () => {
    expect(hashRateLimitKey("public:g:192.0.2.1")).not.toBe(
      hashRateLimitKey("public:g:192.0.2.2"),
    );
  });

  it("never contains the raw key", () => {
    const hash = hashRateLimitKey("public:g:192.0.2.1");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain("192.0.2.1");
  });
});

describe("clientIpFromHeaders", () => {
  it("takes the first address from x-forwarded-for", () => {
    const ip = clientIpFromHeaders((name) =>
      name === "x-forwarded-for" ? "192.0.2.1, 10.0.0.1" : null,
    );
    expect(ip).toBe("192.0.2.1");
  });

  it("falls back to x-real-ip", () => {
    const ip = clientIpFromHeaders((name) =>
      name === "x-real-ip" ? "192.0.2.9" : null,
    );
    expect(ip).toBe("192.0.2.9");
  });

  it("falls back to unknown", () => {
    expect(clientIpFromHeaders(() => null)).toBe("unknown");
  });
});

describe("clientIpFromHeaders platform headers", () => {
  it("prefers platform headers over a client-supplied x-forwarded-for", () => {
    const headers: Record<string, string> = {
      "x-forwarded-for": "203.0.113.50",
      "x-real-ip": "192.0.2.7",
    };
    expect(clientIpFromHeaders((n) => headers[n] ?? null)).toBe("192.0.2.7");
    headers["x-vercel-forwarded-for"] = "192.0.2.8";
    expect(clientIpFromHeaders((n) => headers[n] ?? null)).toBe("192.0.2.8");
  });
});

describe("weightedCount", () => {
  const w = 60_000;
  it("counts the current window in full", () => {
    expect(weightedCount({ count: 3, prevCount: 0, windowStartedAt: 0 }, w, 1000)).toBe(3);
  });
  it("weights the previous window by the time left in it", () => {
    expect(weightedCount({ count: 0, prevCount: 10, windowStartedAt: 0 }, w, 30_000)).toBe(5);
  });
  it("decays a rolled-over window and forgets after two windows", () => {
    expect(weightedCount({ count: 10, prevCount: 0, windowStartedAt: 0 }, w, 90_000)).toBe(5);
    expect(weightedCount({ count: 10, prevCount: 0, windowStartedAt: 0 }, w, 130_000)).toBe(0);
  });
});
