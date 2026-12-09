import { describe, expect, it } from "vitest";

import { isLookupBlocked, MISS_MAX, recordCodeMiss } from "@/server/code-lookup";
import { resolveGuestCode } from "@/server/services/guests";

process.env.AUTH_SECRET ??= "test-auth-secret-test-auth-secret";

describe("guest code lookups", () => {
  it("returns null for unknown and malformed codes alike", async () => {
    expect(await resolveGuestCode("does-not-exist")).toBeNull();
    expect(await resolveGuestCode("")).toBeNull();
    expect(await resolveGuestCode("x".repeat(500))).toBeNull();
  });

  it("blocks a source after too many failed lookups", async () => {
    const ip = `192.0.2.${Math.floor(Math.random() * 250)}-${Date.now()}`;
    expect(await isLookupBlocked(ip)).toBe(false);
    for (let i = 0; i <= MISS_MAX; i += 1) await recordCodeMiss(ip);
    expect(await isLookupBlocked(ip)).toBe(true);
    expect(await isLookupBlocked(`other-${ip}`)).toBe(false);
  });
});
