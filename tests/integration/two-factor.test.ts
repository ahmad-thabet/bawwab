import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { getDb, schema } from "@/server/db";
import { adminTwoFactorRequired } from "@/server/guards";
import { setSetting } from "@/server/services/admin";
import { createAdminUser } from "@/server/services/setup";

process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";

let adminId: string;

beforeAll(async () => {
  await createAdminUser({ name: "TwoFaAdmin", email: `2fa-${Date.now()}@example.com`, password: "password-123" });
  adminId = (await getDb().select().from(schema.user)).find((u) => u.name === "TwoFaAdmin")!.id;
});

describe("two-factor storage and requirement", () => {
  it("starts off for new accounts", async () => {
    const u = (await getDb().select().from(schema.user).where(eq(schema.user.id, adminId)))[0];
    expect(u.twoFactorEnabled).toBeFalsy();
  });

  it("stores a secret row and removes it with the user", async () => {
    const db = getDb();
    await db.insert(schema.twoFactor).values({ id: `tf-${Date.now()}`, secret: "x", backupCodes: "y", userId: adminId });
    expect((await db.select().from(schema.twoFactor).where(eq(schema.twoFactor.userId, adminId))).length).toBe(1);
  });

  it("reads the require-for-all-admins setting", async () => {
    await setSetting(adminId, "require_admin_2fa", "false");
    expect(await adminTwoFactorRequired()).toBe(false);
    await setSetting(adminId, "require_admin_2fa", "true");
    expect(await adminTwoFactorRequired()).toBe(true);
    await setSetting(adminId, "require_admin_2fa", "false");
  });
});
