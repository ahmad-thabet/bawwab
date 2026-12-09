import { beforeAll, describe, expect, it } from "vitest";

import { getDb, schema } from "@/server/db";
import { createClient } from "@/server/services/admin";
import { createEvent } from "@/server/services/events";
import { addGuest } from "@/server/services/guests";
import { getUsage, isAdminUser } from "@/server/services/packages";
import { publishEvent } from "@/server/services/publish";
import { createAdminUser } from "@/server/services/setup";

let adminId: string;
let clientId: string;

beforeAll(async () => {
  process.env.AUTH_SECRET = "test-auth-secret-test-auth-secret";
  const stamp = Date.now();
  await createAdminUser({
    name: "Op",
    email: `op-${stamp}@example.com`,
    password: "password-123",
  });
  const users = await getDb().select().from(schema.user);
  adminId = users.find((u) => u.name === "Op")!.id;
  await createClient(adminId, {
    name: "Cli",
    email: `cli-${stamp}@example.com`,
    password: "password-123",
    locale: "en",
  });
  clientId = (await getDb().select().from(schema.user)).find((u) => u.name === "Cli")!.id;
});

describe("admin creates events directly (v0.5.0)", () => {
  it("recognises admins and not clients", async () => {
    expect(await isAdminUser(adminId)).toBe(true);
    expect(await isAdminUser(clientId)).toBe(false);
  });

  it("lets an admin with no package create, publish and add guests", async () => {
    const created = await createEvent({
      ownerId: adminId,
      templateKey: "wedding-classic",
      title: "Admin event",
      locale: "en",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const guest = await addGuest(created.event.id, adminId, { name: "Sara" });
    expect(guest.ok).toBe(true);
    const published = await publishEvent(created.event.id, adminId);
    // Publishing may still reject empty template content, but never for
    // package reasons.
    if (!published.ok) {
      expect(["no_subscription", "limit_exceeded"]).not.toContain(published.error);
    }
  });

  it("has no usage meter for admins", async () => {
    expect(await getUsage(adminId)).toBeNull();
  });
});
