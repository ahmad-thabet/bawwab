import { eq } from "drizzle-orm";
import { TOTP, URI } from "otpauth";
import { describe, expect, it } from "vitest";

import { confirmAdminMutation } from "@/server/admin-confirmation";
import { getAuth } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { createClient, setClientDisabled } from "@/server/services/admin";
import { createAdminUser } from "@/server/services/setup";

process.env.AUTH_SECRET ??= "test-auth-secret-test-auth-secret";
const password = "test-fixture-password";

function applyCookies(response: Response, headers: Headers) {
  const cookies = new Map((headers.get("cookie") ?? "").split("; ").filter(Boolean).map((cookie) => [cookie.split("=", 1)[0], cookie]));
  for (const field of response.headers.getSetCookie()) {
    const pair = field.split(";", 1)[0];
    cookies.set(pair.split("=", 1)[0], pair);
  }
  headers.set("cookie", [...cookies.values()].join("; "));
}

async function adminFixture() {
  const email = `admin-proof-${crypto.randomUUID()}@example.invalid`;
  await createAdminUser({ name: "Test Confirmation Admin", email, password });
  const [admin] = await getDb().select().from(schema.user).where(eq(schema.user.email, email));
  const api = getAuth().api;
  const headers = new Headers({ origin: "http://localhost:3000", host: "localhost:3000" });
  const result = await api.signInEmail({ body: { email, password }, headers, asResponse: true });
  expect(result.ok).toBe(true);
  applyCookies(result, headers);
  return { api, headers, actor: { id: admin.id, role: "admin" as const, twoFactorEnabled: false } };
}

describe("admin confirmation", () => {
  it("never changes records without fresh proof and accepts the current password", async () => {
    const { headers, actor } = await adminFixture();
    const made = await createClient(actor.id, { name: "Test Client", email: "admin-proof-client@example.invalid" });
    if (!made.ok || !made.user) throw new Error("Client fixture failed");
    const id = made.user.id;
    const apply = async () => (await setClientDisabled(actor.id, id, true)).ok;
    expect(await confirmAdminMutation(actor, headers, undefined, apply)).toBe("invalid");
    expect(await confirmAdminMutation(actor, headers, { method: "password", value: "wrong-password" }, apply)).toBe("invalid");
    const [before] = await getDb().select().from(schema.user).where(eq(schema.user.id, id));
    expect(before.disabled).toBe(false);
    expect(await confirmAdminMutation(actor, headers, { method: "password", value: password }, apply)).toBe("ok");
    const [after] = await getDb().select().from(schema.user).where(eq(schema.user.id, id));
    expect(after.disabled).toBe(true);
    let called = false;
    expect(await confirmAdminMutation(actor, headers, undefined, async () => { called = true; return true; })).toBe("invalid");
    expect(called).toBe(false);
  });

  it("accepts authenticator and one-use recovery code proof for an enrolled admin", async () => {
    const { api, headers, actor } = await adminFixture();
    const enrollment = await api.enableTwoFactor({ body: { password }, headers, asResponse: true });
    expect(enrollment.ok).toBe(true);
    const { totpURI, backupCodes } = await enrollment.json() as { totpURI: string; backupCodes: string[] };
    applyCookies(enrollment, headers);
    const authenticator = URI.parse(totpURI);
    if (!(authenticator instanceof TOTP)) throw new Error("Expected a TOTP fixture");
    const ready = await api.verifyTOTP({ body: { code: authenticator.generate() }, headers, asResponse: true });
    expect(ready.ok).toBe(true);
    applyCookies(ready, headers);
    const enrolled = { ...actor, twoFactorEnabled: true };
    let count = 0;
    const apply = async () => { count++; return true; };
    expect(await confirmAdminMutation(enrolled, headers, { method: "totp", value: authenticator.generate() }, apply)).toBe("ok");
    expect(await confirmAdminMutation(enrolled, headers, { method: "backup", value: backupCodes[0] }, apply)).toBe("ok");
    expect(await confirmAdminMutation(enrolled, headers, { method: "backup", value: backupCodes[0] }, apply)).toBe("invalid");
    expect(count).toBe(2);
  });
});
