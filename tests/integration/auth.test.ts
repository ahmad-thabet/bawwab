import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import {
  adminExists,
  createFirstAdmin,
} from "@/server/services/setup";

const admin = {
  name: "Test Admin",
  email: `admin-${Date.now()}@example.com`,
  password: "super-secret-123",
};

describe("first-admin setup", () => {
  beforeAll(() => {
    process.env.SETUP_TOKEN = "test-setup-token";
    process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";
  });

  it("rejects a wrong setup token", async () => {
    const result = await createFirstAdmin({ ...admin, token: "wrong" });
    expect(result).toEqual({ ok: false, error: "invalid_token" });
    expect(await adminExists()).toBe(false);
  });

  it("creates the first admin with the right token", async () => {
    const result = await createFirstAdmin({ ...admin, token: "test-setup-token" });
    expect(result).toEqual({ ok: true });
    const rows = await getDb()
      .select()
      .from(schema.user)
      .where(eq(schema.user.email, admin.email));
    expect(rows[0]?.role).toBe("admin");
    expect(rows[0]?.disabled).toBe(false);
  });

  it("locks setup once an admin exists", async () => {
    const result = await createFirstAdmin({
      ...admin,
      email: `second-${Date.now()}@example.com`,
      token: "test-setup-token",
    });
    expect(result).toEqual({ ok: false, error: "setup_locked" });
  });

  it("signs the admin in with the password", async () => {
    const { getAuth } = await import("@/server/auth");
    const result = await getAuth().api.signInEmail({
      body: { email: admin.email, password: admin.password },
    });
    expect(result.user?.email).toBe(admin.email);
  });
});
