import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { setSetting } from "@/server/services/admin";
import { createPackage } from "@/server/services/packages";
import { createAdminUser } from "@/server/services/setup";
import { createEvent } from "@/server/services/events";
import { and, count, eq, gte } from "drizzle-orm";
import {
  signUpClient,
  SIGNUP_DAILY_CAP_KEY,
  SIGNUP_ENABLED_KEY,
  TRIAL_PACKAGE_KEY,
} from "@/server/services/signup";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let adminId: string;
let trialPackageId: string;

beforeAll(async () => {
  const stamp = Date.now();
  await createAdminUser({
    name: "SignupAdmin",
    email: `signup-admin-${stamp}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  adminId = users.find((u) => u.name === "SignupAdmin")!.id;
  const pkg = await createPackage({
    name: `trial-${stamp}`,
    maxEvents: 1,
    maxGuestsPerEvent: 100,
    allowedTemplates: ["wedding-classic"],
    personalLinks: true,
    csvImport: true,
    durationDays: 7,
  });
  trialPackageId = pkg.id;
});

async function enableSignup(dailyCap?: string) {
  await setSetting(adminId, SIGNUP_ENABLED_KEY, "true");
  await setSetting(adminId, TRIAL_PACKAGE_KEY, trialPackageId);
  await setSetting(adminId, SIGNUP_DAILY_CAP_KEY, dailyCap ?? "");
}

describe("signUpClient", () => {
  it("rejects when sign-up is disabled (the default)", async () => {
    await setSetting(adminId, SIGNUP_ENABLED_KEY, "false");
    const result = await signUpClient({
      name: "Off User",
      email: "off@example.com",
      password: "password-123",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("disabled");
  });

  it("gives a new signup a trial subscription", async () => {
    await enableSignup();
    const result = await signUpClient({
      name: "Trial User",
      email: "trial@example.com",
      password: "password-123",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.trialEndsAt).toBeInstanceOf(Date);
    const subs = await getDb()
      .select()
      .from(schema.subscription)
      .where(eq(schema.subscription.userId, result.userId));
    expect(subs).toHaveLength(1);
    expect(subs[0].source).toBe("trial");
    expect(subs[0].trialEndsAt).not.toBeNull();
    expect(subs[0].packageId).toBe(trialPackageId);
  });

  it("rejects a duplicate email", async () => {
    await enableSignup();
    const result = await signUpClient({
      name: "Trial Twin",
      email: "trial@example.com",
      password: "password-123",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("email_taken");
  });

  it("enforces the daily signup cap", async () => {
    // Other tests in this file already created trial signups today;
    // the cap must allow exactly one more.
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const existing = await getDb()
      .select({ n: count() })
      .from(schema.subscription)
      .where(
        and(
          eq(schema.subscription.source, "trial"),
          gte(schema.subscription.createdAt, todayStart),
        ),
      );
    await enableSignup(String(existing[0].n + 1));
    const first = await signUpClient({
      name: "Cap One",
      email: "cap-one@example.com",
      password: "password-123",
    });
    expect(first.ok).toBe(true);
    const second = await signUpClient({
      name: "Cap Two",
      email: "cap-two@example.com",
      password: "password-123",
    });
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toBe("cap_reached");
    await enableSignup();
  });

  it("enforces the trial package's limits server-side", async () => {
    await enableSignup();
    const result = await signUpClient({
      name: "Limited User",
      email: "limited@example.com",
      password: "password-123",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Trial package allows exactly 1 event.
    const first = await createEvent({
      ownerId: result.userId,
      templateKey: "wedding-classic",
      title: "First",
      locale: "en",
    });
    expect(first.ok).toBe(true);
    const second = await createEvent({
      ownerId: result.userId,
      templateKey: "wedding-classic",
      title: "Second",
      locale: "en",
    });
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toBe("limit_exceeded");
  });
});
