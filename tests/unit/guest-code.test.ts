import { describe, expect, it } from "vitest";

import { newGuestCode } from "@/server/guest-code";

describe("newGuestCode", () => {
  it("carries at least 80 bits of randomness (128 bits, base64url)", () => {
    const code = newGuestCode();
    expect(code).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(Buffer.from(code, "base64url").length).toBeGreaterThanOrEqual(16);
  });

  it("does not repeat", () => {
    const codes = new Set(Array.from({ length: 1000 }, () => newGuestCode()));
    expect(codes.size).toBe(1000);
  });
});
