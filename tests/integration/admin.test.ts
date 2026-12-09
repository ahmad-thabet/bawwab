import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import {
  createClient,
  isTemplateEnabled,
  listAuditLog,
  resetClientPassword,
  setClientDisabled,
  setSetting,
  setTemplateEnabled,
  getSetting,
  usageOverview,
} from "@/server/services/admin";
import { createAdminUser } from "@/server/services/setup";
import { createEvent } from "@/server/services/events";
import { grantTestPackage } from "./helpers";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";


async function signInOk(email: string, password: string): Promise<boolean> {
  const { getAuth } = await import("@/server/auth");
  try {
    const result = await getAuth().api.signInEmail({
      body: { email, password },
    });
    return Boolean(result?.user);
  } catch {
    return false; // Better Auth throws on bad credentials
  }
}

let adminId: string;
const stamp = Date.now();

beforeAll(async () => {
  await createAdminUser({
    name: "Boss",
    email: `boss-${stamp}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  adminId = users.find((u) => u.name === "Boss")!.id;
});

describe("admin service", () => {
  it("onboards a client end to end: create, sign in, create an event", async () => {
    const email = `client-${stamp}@example.com`;
    const created = await createClient(adminId, {
      name: "New Client",
      email,
      password: "client-pass-123",
    });
    if (!created.ok || !created.user) throw new Error("setup failed");
    const clientId = created.user.id;
    expect(created.user.role).toBe("client");

    // The credential password actually signs in.
    expect(await signInOk(email, "client-pass-123")).toBe(true);

    // The client lands on the default Free package and can create an event.
    const event = await createEvent({
      ownerId: clientId,
      templateKey: "wedding-classic",
      title: "First event",
      locale: "en",
    });
    expect(event.ok).toBe(true);

    // The creation was audited.
    const audit = await listAuditLog(10);
    expect(
      audit.some((r) => r.action === "client.create" && r.target === clientId),
    ).toBe(true);
  });

  it("rejects a duplicate email", async () => {
    const dup = await createClient(adminId, {
      name: "Dup",
      email: `client-${stamp}@example.com`,
      password: "client-pass-123",
    });
    expect(dup).toEqual({ ok: false, error: "email_taken" });
  });

  it("resets a client password and the new one signs in", async () => {
    const email = `reset-${stamp}@example.com`;
    const created = await createClient(adminId, {
      name: "Resettable",
      email,
      password: "old-pass-123",
    });
    if (!created.ok || !created.user) throw new Error("setup failed");
    const reset = await resetClientPassword(adminId, created.user.id, "new-pass-456");
    expect(reset.ok).toBe(true);
    expect(await signInOk(email, "old-pass-123")).toBe(false);
    expect(await signInOk(email, "new-pass-456")).toBe(true);
  });

  it("disables and re-enables a client", async () => {
    const created = await createClient(adminId, {
      name: "Toggle",
      email: `toggle-${stamp}@example.com`,
      password: "client-pass-123",
    });
    if (!created.ok || !created.user) throw new Error("setup failed");
    expect((await setClientDisabled(adminId, created.user.id, true)).ok).toBe(true);
    const users = await getDb().select().from(schema.user);
    expect(users.find((u) => u.id === created.user!.id)?.disabled).toBe(true);
    expect((await setClientDisabled(adminId, created.user.id, false)).ok).toBe(true);
  });

  it("template enable/disable is enforced in createEvent", async () => {
    await setTemplateEnabled(adminId, "birthday-fun", false);
    expect(await isTemplateEnabled("birthday-fun")).toBe(false);
    expect(await isTemplateEnabled("wedding-classic")).toBe(true); // untouched

    const created = await createClient(adminId, {
      name: "Picked",
      email: `picked-${stamp}@example.com`,
      password: "client-pass-123",
    });
    if (!created.ok || !created.user) throw new Error("setup failed");
    await grantTestPackage(created.user.id);
    const blocked = await createEvent({
      ownerId: created.user.id,
      templateKey: "birthday-fun",
      title: "Nope",
      locale: "en",
    });
    expect(blocked).toEqual({ ok: false, error: "template_disabled" });
    await setTemplateEnabled(adminId, "birthday-fun", true);
  });

  it("stores site settings and reports usage overview", async () => {
    await setSetting(adminId, "site_name", "Test Site");
    expect(await getSetting("site_name")).toBe("Test Site");
    const overview = await usageOverview();
    expect(overview.clients).toBeGreaterThan(0);
    expect(overview.events).toBeGreaterThan(0);
  });

  it("revokes sessions on disable and on password reset, and blocks disabled sign-in", async () => {
    const email = `revoke-${stamp}@example.com`;
    const created = await createClient(adminId, {
      name: "Revoke Test",
      email,
      password: "client-pass-123",
    });
    const userId = (created as { user: { id: string } }).user.id;
    const { getAuth } = await import("@/server/auth");
    await getAuth().api.signInEmail({ body: { email, password: "client-pass-123" } });
    const sessionCount = async () =>
      (await getDb().select().from(schema.session).where(eq(schema.session.userId, userId)))
        .length;
    expect(await sessionCount()).toBe(1);
    await resetClientPassword(adminId, userId, "new-pass-456");
    expect(await sessionCount()).toBe(0);
    await getAuth().api.signInEmail({ body: { email, password: "new-pass-456" } });
    expect(await sessionCount()).toBe(1);
    await setClientDisabled(adminId, userId, true);
    expect(await sessionCount()).toBe(0);
    expect(await signInOk(email, "new-pass-456")).toBe(false);
    expect(await sessionCount()).toBe(0);
  });

  it("sets HttpOnly and SameSite=Lax on the session cookie", async () => {
    const email = `cookie-${stamp}@example.com`;
    await createClient(adminId, { name: "Cookie", email, password: "client-pass-123" });
    const { getAuth } = await import("@/server/auth");
    const response = await getAuth().api.signInEmail({
      body: { email, password: "client-pass-123" },
      asResponse: true,
    });
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it("does not reveal whether an account exists on sign-in", async () => {
    const email = `exists-${stamp}@example.com`;
    await createClient(adminId, { name: "Exists", email, password: "client-pass-123" });
    const { getAuth } = await import("@/server/auth");
    const failure = async (e: string) => {
      try {
        await getAuth().api.signInEmail({ body: { email: e, password: "wrong-password-1" } });
        return null;
      } catch (error) {
        const err = error as { status?: string; body?: { message?: string } };
        return [err.status, err.body?.message];
      }
    };
    expect(await failure(email)).toEqual(await failure(`nobody-${stamp}@example.com`));
  });
});

describe("temporary passwords", () => {
  it("flags admin-chosen passwords and clears the flag when the client sets their own", async () => {
    const email = `flag-${stamp}@example.com`;
    const created = await createClient(adminId, { name: "Flag", email, password: "temp-pass-123" });
    const user = (created as { user: { id: string } }).user;
    const flag = async () =>
      (await getDb().select().from(schema.user).where(eq(schema.user.id, user.id)))[0]
        .mustChangePassword;
    expect(flag()).resolves.toBe(true);
    const { clearMustChangePassword } = await import("@/server/services/admin");
    await clearMustChangePassword(user.id);
    expect(await flag()).toBe(false);
    await resetClientPassword(adminId, user.id, "temp-pass-456");
    expect(await flag()).toBe(true);
  });

  it("does not flag invite-created clients", async () => {
    const email = `noflag-${stamp}@example.com`;
    const created = await createClient(adminId, { name: "No Flag", email });
    const user = (created as { user: { mustChangePassword: boolean } }).user;
    expect(user.mustChangePassword).toBe(false);
  });
});
