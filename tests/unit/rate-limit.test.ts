import { describe, expect, it } from "vitest";

import { clientIpFromHeaders, hashRateLimitKey } from "@/server/rate-limit";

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
