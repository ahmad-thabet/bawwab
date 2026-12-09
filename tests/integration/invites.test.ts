import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createClient } from "@/server/services/admin";
import {
  INVITE_TTL_MS,
  acceptInvite,
  getInvite,
  hashInviteToken,
  issueInvite,
} from "@/server/services/invites";
import { createAdminUser } from "@/server/services/setup";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

const stamp = Date.now();
let adminId: string;

async function newClient(tag: string) {
  const created = await createClient(adminId, {
    name: `Invitee ${tag}`,
    email: `invitee-${tag}-${stamp}@example.com`,
  });
  const user = (created as { user: { id: string; email: string } }).user;
  return user;
}

async function signIn(email: string, password: string): Promise<boolean> {
  const { getAuth } = await import("@/server/auth");
  try {
    return Boolean((await getAuth().api.signInEmail({ body: { email, password } }))?.user);
  } catch {
    return false;
  }
}

beforeAll(async () => {
  await createAdminUser({
    name: "Inviter",
    email: `inviter-${stamp}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  adminId = users.find((u) => u.name === "Inviter")!.id;
});

describe("invite links", () => {
  it("lets a client with no password set one, once", async () => {
    const user = await newClient("once");
    expect(await signIn(user.email, "anything-123")).toBe(false);
    const { token } = await issueInvite(user.id);
    expect((await getInvite(token)).status).toBe("valid");
    expect(await acceptInvite(token, "my-new-pass-1")).toEqual({ ok: true });
    expect(await signIn(user.email, "my-new-pass-1")).toBe(true);
    expect(await acceptInvite(token, "another-pass-2")).toEqual({ ok: false, error: "used" });
    expect((await getInvite(token)).status).toBe("used");
    expect(await signIn(user.email, "another-pass-2")).toBe(false);
  });

  it("stores only a hash, never the token", async () => {
    const user = await newClient("hash");
    const { token } = await issueInvite(user.id);
    const rows = await getDb()
      .select()
      .from(schema.inviteToken)
      .where(eq(schema.inviteToken.userId, user.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toBe(hashInviteToken(token));
    expect(JSON.stringify(rows[0])).not.toContain(token);
  });

  it("expires after 7 days", async () => {
    const user = await newClient("expiry");
    const t0 = Date.now();
    const { token } = await issueInvite(user.id, t0);
    expect((await getInvite(token, t0 + INVITE_TTL_MS - 1000)).status).toBe("valid");
    expect((await getInvite(token, t0 + INVITE_TTL_MS + 1000)).status).toBe("expired");
    expect(await acceptInvite(token, "late-pass-123", t0 + INVITE_TTL_MS + 1000)).toEqual({
      ok: false,
      error: "expired",
    });
  });

  it("voids the older invite when a new one is issued", async () => {
    const user = await newClient("void");
    const first = await issueInvite(user.id);
    const second = await issueInvite(user.id);
    expect((await getInvite(first.token)).status).toBe("invalid");
    expect((await getInvite(second.token)).status).toBe("valid");
  });

  it("rejects short passwords and unknown tokens", async () => {
    const user = await newClient("short");
    const { token } = await issueInvite(user.id);
    expect(await acceptInvite(token, "short")).toEqual({ ok: false, error: "too_short" });
    expect((await getInvite(token)).status).toBe("valid");
    expect(await acceptInvite("not-a-token", "long-enough-1")).toEqual({
      ok: false,
      error: "invalid",
    });
  });

  it("two parallel accepts cannot both win", async () => {
    const user = await newClient("race");
    const { token } = await issueInvite(user.id);
    const results = await Promise.all([
      acceptInvite(token, "race-pass-one-1"),
      acceptInvite(token, "race-pass-two-2"),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });
});
