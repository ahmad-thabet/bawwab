import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "@/server/password";

describe("password hashing (argon2id)", () => {
  it("round-trips a password", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    await expect(
      verifyPassword({ password: "correct horse battery staple", hash }),
    ).resolves.toBe(true);
    await expect(
      verifyPassword({ password: "wrong", hash }),
    ).resolves.toBe(false);
  });

  it("rejects malformed hashes instead of throwing", async () => {
    await expect(
      verifyPassword({ password: "x", hash: "not-a-hash" }),
    ).resolves.toBe(false);
  });
});
