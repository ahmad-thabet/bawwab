import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createFirstAdmin } from "@/server/services/setup";

/**
 * Multi-domain auth (plan v0.4.1): sign-in must work on every domain of
 * the Vercel project, not only the one APP_URL names. Regression test for
 * the production bug where the login form on bawwab-alpha.vercel.app got
 * 403 "Invalid origin" because trusted origins came from APP_URL alone.
 */

process.env.SETUP_TOKEN = "test-setup-token";
process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";
// Deliberately NOT setting APP_URL: the point is that nothing depends on it.

const admin = {
  name: "Origin Admin",
  email: `origin-admin-${Date.now()}@example.com`,
  password: "super-secret-123",
};

let signInCount = 0;

async function signInRequest(host: string, origin: string) {
  const { getAuth } = await import("@/server/auth");
  // A distinct client IP per request keeps the test clear of the
  // sign-in rate limit (3 per 10 seconds per IP).
  signInCount += 1;
  return getAuth().handler(
    new Request(`https://${host}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host,
        origin,
        "x-forwarded-for": `10.200.0.${signInCount}`,
        // A cookie makes better-auth run its origin validation (it is
        // skipped on cookie-less requests); browsers carry one after the
        // first visit, which is exactly when the production 403 appeared.
        cookie: "bawwab-test=1",
      },
      body: JSON.stringify({ email: admin.email, password: admin.password }),
    }),
  );
}

describe("multi-domain auth origin handling", () => {
  let adminId: string;

  beforeAll(async () => {
    const result = await createFirstAdmin({ ...admin, token: "test-setup-token" });
    expect(result).toEqual({ ok: true });
    const rows = await getDb()
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, admin.email));
    adminId = rows[0].id;
  });

  it("signs in on the primary project domain", async () => {
    const res = await signInRequest(
      "bawwab-ahmad-thabets-projects.vercel.app",
      "https://bawwab-ahmad-thabets-projects.vercel.app",
    );
    expect(res.status).toBe(200);
  });

  it("signs in on the secondary project domain (the reported bug)", async () => {
    const res = await signInRequest(
      "bawwab-alpha.vercel.app",
      "https://bawwab-alpha.vercel.app",
    );
    expect(res.status).toBe(200);
  });

  it("signs in on a per-deployment preview URL", async () => {
    const host = "bawwab-git-feat-x-ahmad-thabets-projects.vercel.app";
    const res = await signInRequest(host, `https://${host}`);
    expect(res.status).toBe(200);
  });

  it("rejects an origin that is not an app host", async () => {
    const res = await signInRequest(
      "bawwab-alpha.vercel.app",
      "https://evil.example.com",
    );
    expect(res.status).toBe(403);
  });

  it("signs in on a verified custom domain", async () => {
    await getDb().insert(schema.customDomain).values({
      id: randomUUID(),
      host: "invites.example.com",
      clientId: adminId,
      verifiedAt: new Date(),
    });
    const res = await signInRequest(
      "invites.example.com",
      "https://invites.example.com",
    );
    expect(res.status).toBe(200);
  });

  it("rejects an unverified custom domain", async () => {
    await getDb().insert(schema.customDomain).values({
      id: randomUUID(),
      host: "pending.example.com",
      clientId: adminId,
    });
    const res = await signInRequest(
      "pending.example.com",
      "https://pending.example.com",
    );
    expect(res.status).toBe(403);
  });
});
